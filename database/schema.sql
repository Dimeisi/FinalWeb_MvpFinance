-- =====================================================================
-- schema.sql — creates the whole ORTAQ database structure (PostgreSQL)
--
--   1. tables   (16 tables with keys and constraints)
--   2. indexes
--   3. views    (numbers that are calculated, never stored)
--   4. triggers (rules that span several tables)
--
-- Run it with:  npm run db:setup   (from server/, runs schema.sql then seed.sql)
-- or with psql: psql -U postgres -h localhost -d ortaq -f schema.sql
-- WARNING: deletes and recreates every table.
-- =====================================================================



-- =====================================================================
-- 01_tables.sql — every table of the ORTAQ database
--
-- 16 tables in three groups:
--   Lookup tables  roles, regions, cities, industries, company_stages,
--                  round_statuses, payment_statuses, payment_methods
--   People         users
--   Business       companies, funding_rounds, round_status_history,
--                  investments, payments, certificates, watchlist
--
-- Design rules used throughout:
--   * Fixed lists live in lookup tables, never as free text. Most lookup
--     tables use a short text code as the primary key ('investor',
--     'raising', 'kaspi'), so the data stays readable and CHECKs read
--     like plain English.
--   * Money is NUMERIC(14,2): exact (never FLOAT), with tiyn, because a
--     5% fee produces fractions of a tenge.
--   * Numbers that can be calculated (amount raised, investor count,
--     equity %, fee in tenge) are NOT stored. Views calculate them
--     (03_views.sql).
--   * Payments are the only record of whether money arrived. An
--     investment counts as paid when it has a successful payment.
--   * Rows with money attached are never deleted (ON DELETE RESTRICT).
--     Users are deactivated with is_active = false instead.
--
-- Running this file deletes and recreates everything.
-- =====================================================================

DROP TABLE IF EXISTS
  certificates, payments, investments, watchlist, round_status_history,
  funding_rounds, companies, users,
  cities, regions, roles, industries, company_stages,
  round_statuses, payment_statuses, payment_methods
CASCADE;
DROP SEQUENCE IF EXISTS payment_reference_seq;


-- =====================================================================
-- 1. Lookup tables (short fixed lists)
-- =====================================================================

CREATE TABLE roles (
  code  TEXT PRIMARY KEY CHECK (code ~ '^[a-z_]+$'),
  name  TEXT NOT NULL
);

CREATE TABLE regions (
  id       SERIAL PRIMARY KEY,
  name_en  TEXT NOT NULL UNIQUE,
  name_ru  TEXT NOT NULL UNIQUE
);

CREATE TABLE cities (
  id         SERIAL  PRIMARY KEY,
  region_id  INTEGER NOT NULL REFERENCES regions (id),
  name_en    TEXT    NOT NULL,
  name_ru    TEXT    NOT NULL,
  CONSTRAINT cities_unique_name_in_region UNIQUE (region_id, name_en)
);

CREATE TABLE industries (
  code     TEXT PRIMARY KEY CHECK (code ~ '^[a-z_]+$'),
  name_en  TEXT NOT NULL UNIQUE,
  name_ru  TEXT NOT NULL UNIQUE
);

CREATE TABLE company_stages (
  code  TEXT PRIMARY KEY CHECK (code ~ '^[a-z_]+$'),
  name  TEXT NOT NULL
);

CREATE TABLE round_statuses (
  code  TEXT PRIMARY KEY CHECK (code ~ '^[a-z_]+$'),
  name  TEXT NOT NULL
);

CREATE TABLE payment_statuses (
  code  TEXT PRIMARY KEY CHECK (code ~ '^[a-z_]+$'),
  name  TEXT NOT NULL
);

CREATE TABLE payment_methods (
  code  TEXT PRIMARY KEY CHECK (code ~ '^[a-z_]+$'),
  name  TEXT NOT NULL
);


-- =====================================================================
-- 2. Users (investors, business owners and admins)
-- =====================================================================

CREATE TABLE users (
  id             SERIAL      PRIMARY KEY,
  role           TEXT        NOT NULL REFERENCES roles (code),
  first_name     TEXT        NOT NULL CHECK (length(btrim(first_name)) >= 2),
  last_name      TEXT        NOT NULL CHECK (length(btrim(last_name)) >= 2),
  middle_name    TEXT        CHECK (length(btrim(middle_name)) >= 2),   -- patronymic, optional
  email          TEXT        NOT NULL,
  phone          TEXT        NOT NULL,
  birth_date     DATE        NOT NULL,
  city_id        INTEGER     REFERENCES cities (id),
  referred_by    INTEGER     REFERENCES users (id) ON DELETE SET NULL,  -- who invited this user
  password_hash  TEXT        NOT NULL,
  is_active      BOOLEAN     NOT NULL DEFAULT true,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT users_email_unique   UNIQUE (email),
  CONSTRAINT users_phone_unique   UNIQUE (phone),
  -- Emails are stored in lower case, so UNIQUE also ignores case
  CONSTRAINT users_email_format   CHECK (email ~ '^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$'),
  -- Kazakhstan numbers: +7 7XX XXX XX XX, stored without spaces
  CONSTRAINT users_phone_format   CHECK (phone ~ '^\+77[0-9]{9}$'),
  -- Must be 18 or older on the day the account was created
  CONSTRAINT users_adult          CHECK (birth_date <= (created_at - INTERVAL '18 years')::date),
  CONSTRAINT users_birth_realistic CHECK (birth_date >= DATE '1920-01-01'),
  CONSTRAINT users_not_self_referred CHECK (referred_by <> id),
  -- Lets other tables reference "a user who has this role" (see companies)
  CONSTRAINT users_id_role_unique UNIQUE (id, role)
);


-- =====================================================================
-- 3. Companies and their funding rounds
-- =====================================================================

CREATE TABLE companies (
  id            SERIAL      PRIMARY KEY,
  owner_id      INTEGER     NOT NULL,
  -- Always 'business'. Together with owner_id it forms a foreign key to
  -- users (id, role), so only a business account can own a company.
  owner_role    TEXT        NOT NULL DEFAULT 'business' CHECK (owner_role = 'business'),
  name          TEXT        NOT NULL CHECK (length(btrim(name)) >= 2),
  industry      TEXT        NOT NULL REFERENCES industries (code),
  city_id       INTEGER     NOT NULL REFERENCES cities (id),
  tagline       TEXT        NOT NULL CHECK (length(tagline) BETWEEN 10 AND 80),
  description   TEXT        NOT NULL CHECK (length(description) >= 50),
  founded_year  SMALLINT    CHECK (founded_year >= 1990),
  employees     INTEGER     CHECK (employees BETWEEN 1 AND 100000),
  featured      BOOLEAN     NOT NULL DEFAULT false,   -- shown first on the marketplace
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT companies_one_per_owner UNIQUE (owner_id),
  CONSTRAINT companies_founded_not_future CHECK (founded_year <= EXTRACT(YEAR FROM created_at)),
  CONSTRAINT companies_owner_is_business
    FOREIGN KEY (owner_id, owner_role) REFERENCES users (id, role)
);

-- One row per fundraising campaign. A company can raise several times
-- (round 1, round 2, ...), so the money terms live here, not on the company.
CREATE TABLE funding_rounds (
  id              SERIAL        PRIMARY KEY,
  company_id      INTEGER       NOT NULL REFERENCES companies (id),
  round_number    SMALLINT      NOT NULL CHECK (round_number >= 1),
  -- Stage describes the company at the moment it raises, so it belongs to the round
  stage           TEXT          NOT NULL REFERENCES company_stages (code),
  use_of_funds    TEXT          NOT NULL CHECK (length(use_of_funds) >= 20),
  funding_goal    NUMERIC(14,2) NOT NULL CHECK (funding_goal >= 1000000),
  valuation       NUMERIC(14,2) NOT NULL,
  min_investment  NUMERIC(14,2) NOT NULL CHECK (min_investment >= 1000),
  status          TEXT          NOT NULL DEFAULT 'under_review' REFERENCES round_statuses (code),
  opens_at        DATE          NOT NULL DEFAULT CURRENT_DATE,
  closes_at       DATE          NOT NULL,
  created_at      TIMESTAMPTZ   NOT NULL DEFAULT now(),
  -- The admin who approved or rejected the round, and when
  reviewed_by     INTEGER,
  reviewer_role   TEXT          NOT NULL DEFAULT 'admin' CHECK (reviewer_role = 'admin'),
  reviewed_at     TIMESTAMPTZ,

  CONSTRAINT rounds_unique_number      UNIQUE (company_id, round_number),
  CONSTRAINT rounds_valuation_above_goal CHECK (valuation > funding_goal),
  -- The company sells between 1% and 49% of itself, so the founders keep control
  CONSTRAINT rounds_equity_1_to_49     CHECK (funding_goal / valuation BETWEEN 0.01 AND 0.49),
  CONSTRAINT rounds_min_within_goal    CHECK (min_investment <= funding_goal),
  CONSTRAINT rounds_dates_in_order     CHECK (closes_at > opens_at),
  -- A round leaves 'under_review' only after an admin looks at it
  CONSTRAINT rounds_reviewed_unless_pending CHECK ((status = 'under_review') = (reviewed_by IS NULL)),
  CONSTRAINT rounds_review_complete    CHECK ((reviewed_by IS NULL) = (reviewed_at IS NULL)),
  CONSTRAINT rounds_reviewer_is_admin
    FOREIGN KEY (reviewed_by, reviewer_role) REFERENCES users (id, role)
);

-- Every status change of a round, written automatically by a trigger
-- (04_triggers.sql). The admin panel shows it as an audit trail.
CREATE TABLE round_status_history (
  id          SERIAL      PRIMARY KEY,
  round_id    INTEGER     NOT NULL REFERENCES funding_rounds (id) ON DELETE CASCADE,
  old_status  TEXT        REFERENCES round_statuses (code),   -- NULL when the round is created
  new_status  TEXT        NOT NULL REFERENCES round_statuses (code),
  changed_at  TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT history_status_changed CHECK (old_status IS DISTINCT FROM new_status)
);


-- =====================================================================
-- 4. Money: investments, payments, certificates
-- =====================================================================

-- An investor's decision to put an amount into a round. Whether the
-- money arrived is recorded in payments, not here.
CREATE TABLE investments (
  id             SERIAL        PRIMARY KEY,
  investor_id    INTEGER       NOT NULL,
  investor_role  TEXT          NOT NULL DEFAULT 'investor' CHECK (investor_role = 'investor'),
  round_id       INTEGER       NOT NULL REFERENCES funding_rounds (id),
  amount         NUMERIC(14,2) NOT NULL CHECK (amount > 0),
  created_at     TIMESTAMPTZ   NOT NULL DEFAULT now(),

  CONSTRAINT investments_investor_is_investor
    FOREIGN KEY (investor_id, investor_role) REFERENCES users (id, role)
);

-- Payment references look like PAY-10000001 and are handed out by the database
CREATE SEQUENCE payment_reference_seq START 10000001;

-- One row per payment attempt. An attempt can fail and the investor can
-- try again, so one investment can have several payments.
CREATE TABLE payments (
  id             SERIAL       PRIMARY KEY,
  investment_id  INTEGER      NOT NULL REFERENCES investments (id),
  method         TEXT         NOT NULL REFERENCES payment_methods (code),
  status         TEXT         NOT NULL DEFAULT 'pending' REFERENCES payment_statuses (code),
  -- The platform fee in force when the payment was made. Stored, because
  -- the rate may change later and old revenue must stay correct.
  fee_rate       NUMERIC(5,4) NOT NULL DEFAULT 0.05 CHECK (fee_rate >= 0 AND fee_rate < 1),
  reference      TEXT         NOT NULL DEFAULT 'PAY-' || nextval('payment_reference_seq'),
  created_at     TIMESTAMPTZ  NOT NULL DEFAULT now(),
  paid_at        TIMESTAMPTZ,

  CONSTRAINT payments_reference_unique UNIQUE (reference),
  CONSTRAINT payments_reference_format CHECK (reference ~ '^PAY-[0-9]{8}$'),
  -- paid_at is filled exactly when the payment succeeded
  CONSTRAINT payments_paid_at_on_success CHECK ((status = 'success') = (paid_at IS NOT NULL)),
  CONSTRAINT payments_paid_after_created CHECK (paid_at >= created_at),
  -- Lets certificates reference "a payment with this status"
  CONSTRAINT payments_id_status_unique UNIQUE (id, status)
);

-- The ownership certificate. One per successful payment, issued by a trigger.
CREATE TABLE certificates (
  id              SERIAL      PRIMARY KEY,
  payment_id      INTEGER     NOT NULL,
  -- Always 'success'. With payment_id it forms a foreign key to
  -- payments (id, status), so a failed payment can never get a certificate.
  payment_status  TEXT        NOT NULL DEFAULT 'success' CHECK (payment_status = 'success'),
  certificate_no  TEXT        NOT NULL,
  issued_at       TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT certificates_one_per_payment UNIQUE (payment_id),
  CONSTRAINT certificates_number_unique   UNIQUE (certificate_no),
  CONSTRAINT certificates_number_format   CHECK (certificate_no ~ '^ORT-[0-9]{4}-[0-9]{6,}$'),
  CONSTRAINT certificates_payment_succeeded
    FOREIGN KEY (payment_id, payment_status) REFERENCES payments (id, status)
);


-- =====================================================================
-- 5. Watchlist (companies an investor saved) — a many-to-many table
-- =====================================================================

CREATE TABLE watchlist (
  user_id     INTEGER     NOT NULL,
  user_role   TEXT        NOT NULL DEFAULT 'investor' CHECK (user_role = 'investor'),
  company_id  INTEGER     NOT NULL REFERENCES companies (id) ON DELETE CASCADE,
  added_at    TIMESTAMPTZ NOT NULL DEFAULT now(),

  -- The pair is the key, so the same company cannot be saved twice
  PRIMARY KEY (user_id, company_id),
  CONSTRAINT watchlist_user_is_investor
    FOREIGN KEY (user_id, user_role) REFERENCES users (id, role) ON DELETE CASCADE
);


-- =====================================================================
-- 02_indexes.sql — indexes
--
-- PostgreSQL creates an index automatically for every PRIMARY KEY and
-- UNIQUE constraint, but NOT for foreign keys. The indexes below cover
-- the foreign keys the app joins on and the columns it filters by.
--
-- Two of them are UNIQUE partial indexes: they enforce a business rule
-- for only some rows (WHERE ...), which a normal UNIQUE constraint can't.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Business rules
-- ---------------------------------------------------------------------

-- A company can have only one open round at a time (waiting for review
-- or raising). Finished rounds (funded, closed, rejected) don't count.
CREATE UNIQUE INDEX rounds_one_open_per_company
  ON funding_rounds (company_id)
  WHERE status IN ('under_review', 'raising');

-- An investment can be paid only once. Failed attempts don't count.
CREATE UNIQUE INDEX payments_one_success_per_investment
  ON payments (investment_id)
  WHERE status = 'success';


-- ---------------------------------------------------------------------
-- Foreign keys used in joins
-- ---------------------------------------------------------------------

CREATE INDEX cities_region            ON cities (region_id);
CREATE INDEX users_city               ON users (city_id);
CREATE INDEX users_referred_by        ON users (referred_by);
CREATE INDEX companies_industry       ON companies (industry);
CREATE INDEX companies_city           ON companies (city_id);
-- funding_rounds (company_id) is already covered by UNIQUE (company_id, round_number)
CREATE INDEX history_round            ON round_status_history (round_id);
CREATE INDEX investments_investor     ON investments (investor_id);
CREATE INDEX investments_round        ON investments (round_id);
CREATE INDEX payments_investment      ON payments (investment_id);
-- watchlist (user_id) is already covered by the primary key (user_id, company_id)
CREATE INDEX watchlist_company        ON watchlist (company_id);


-- ---------------------------------------------------------------------
-- Filters the app and the admin panel use often
-- ---------------------------------------------------------------------

-- Marketplace and admin: rounds by status ("raising", "under_review")
CREATE INDEX rounds_status            ON funding_rounds (status);

-- Admin: users by role, and searching people by name
CREATE INDEX users_role               ON users (role);
CREATE INDEX users_name               ON users (last_name, first_name);

-- Revenue reports group successful payments by date. A partial index
-- holds only successful payments, so it stays small.
CREATE INDEX payments_paid_at_success ON payments (paid_at) WHERE status = 'success';


-- =====================================================================
-- 03_views.sql — views (saved queries)
--
-- The tables store only facts. Everything that can be calculated from
-- them (amount raised, investor count, equity %, the 5% fee in tenge) is
-- calculated here, in one place, so no page can calculate it differently.
--
--   paid_investments   investments that have a successful payment, with fee and equity
--   round_progress     every round with raised amount, investors, % funded
--   company_cards      what the marketplace shows: company + its latest public round
--   platform_revenue   ORTAQ's fee income per month
-- =====================================================================

-- ---------------------------------------------------------------------
-- paid_investments: one row per investment whose money arrived.
-- "Paid" means: there is a payment with status 'success' (payments are
-- the only source of truth). Failed and pending attempts are left out.
-- ---------------------------------------------------------------------
CREATE VIEW paid_investments AS
SELECT
  i.id                                   AS investment_id,
  i.investor_id,
  i.round_id,
  r.company_id,
  i.amount,
  i.created_at,
  p.id                                   AS payment_id,
  p.method,
  p.reference,
  p.paid_at,
  p.fee_rate,
  ROUND(i.amount * p.fee_rate, 2)            AS fee_amount,    -- what ORTAQ keeps
  i.amount - ROUND(i.amount * p.fee_rate, 2) AS net_amount,    -- what the business receives
  ROUND(i.amount / r.valuation * 100, 5)     AS equity_pct,    -- share of the company bought
  ce.certificate_no
FROM investments i
JOIN payments p        ON p.investment_id = i.id AND p.status = 'success'
JOIN funding_rounds r  ON r.id = i.round_id
LEFT JOIN certificates ce ON ce.payment_id = p.id;


-- ---------------------------------------------------------------------
-- round_progress: every round with its live numbers.
-- The totals come from a subquery that groups paid investments by round.
-- LEFT JOIN keeps rounds that have no investments yet (raised = 0).
-- ---------------------------------------------------------------------
CREATE VIEW round_progress AS
SELECT
  r.id                                         AS round_id,
  r.company_id,
  r.round_number,
  r.stage,
  r.status,
  -- A raising round whose deadline has passed is shown as closed
  CASE WHEN r.status = 'raising' AND r.closes_at < CURRENT_DATE
       THEN 'closed' ELSE r.status END          AS display_status,
  r.use_of_funds,
  r.funding_goal,
  r.valuation,
  r.min_investment,
  r.opens_at,
  r.closes_at,
  r.created_at,
  r.reviewed_by,
  r.reviewed_at,
  COALESCE(t.raised, 0)                        AS raised,
  r.funding_goal - COALESCE(t.raised, 0)       AS remaining,
  COALESCE(t.investor_count, 0)                AS investor_count,
  COALESCE(t.investment_count, 0)              AS investment_count,
  ROUND(COALESCE(t.raised, 0) / r.funding_goal * 100, 1) AS progress_pct,
  ROUND(r.funding_goal / r.valuation * 100, 2) AS equity_offered_pct
FROM funding_rounds r
LEFT JOIN (
  SELECT round_id,
         SUM(amount)                 AS raised,
         COUNT(DISTINCT investor_id) AS investor_count,
         COUNT(*)                    AS investment_count
  FROM paid_investments
  GROUP BY round_id
) t ON t.round_id = r.id;


-- ---------------------------------------------------------------------
-- company_cards: one row per company that has a public round
-- (raising, funded or closed), showing its LATEST public round.
-- The correlated subquery finds that round number for each company.
-- Companies whose only round is under review or rejected are not listed.
-- ---------------------------------------------------------------------
CREATE VIEW company_cards AS
SELECT
  c.id,
  c.owner_id,
  c.name,
  c.industry,
  c.tagline,
  c.description,
  c.founded_year,
  c.employees,
  c.featured,
  c.created_at,
  c.city_id,
  ci.name_en         AS city,
  ci.name_ru         AS city_ru,
  rg.name_en         AS region,
  rp.round_id,
  rp.round_number,
  rp.stage,
  rp.display_status  AS status,
  rp.use_of_funds,
  rp.funding_goal,
  rp.valuation,
  rp.min_investment,
  rp.opens_at,
  rp.closes_at,
  rp.raised,
  rp.remaining,
  rp.investor_count,
  rp.progress_pct,
  rp.equity_offered_pct
FROM companies c
JOIN cities ci         ON ci.id = c.city_id
JOIN regions rg        ON rg.id = ci.region_id
JOIN round_progress rp ON rp.company_id = c.id
WHERE rp.round_number = (
  SELECT MAX(r2.round_number)
  FROM funding_rounds r2
  WHERE r2.company_id = c.id
    AND r2.status IN ('raising', 'funded', 'closed')
);


-- ---------------------------------------------------------------------
-- platform_revenue: what ORTAQ earned each month from the 5% fee.
-- ---------------------------------------------------------------------
CREATE VIEW platform_revenue AS
SELECT
  date_trunc('month', paid_at)::date AS month,
  COUNT(*)                           AS payments,
  SUM(amount)                        AS gross_amount,        -- money investors paid
  SUM(fee_amount)                    AS fee_revenue,         -- ORTAQ's income
  SUM(net_amount)                    AS paid_to_businesses
FROM paid_investments
GROUP BY date_trunc('month', paid_at);


-- =====================================================================
-- 04_triggers.sql — triggers
--
-- Rule of the project: constraints first (CHECK, FOREIGN KEY, UNIQUE),
-- triggers only for rules that compare rows in DIFFERENT tables, which a
-- constraint cannot do. Because these rules live in the database, they
-- hold even when someone writes to it directly, bypassing the app.
--
--   T1  investments     BEFORE INSERT   the round accepts this investment
--   T2  payments        BEFORE success  the payment does not overfund the round
--   T3  payments        AFTER success   mark the round 'funded' when the goal is reached
--   T4  payments        AFTER success   issue the ownership certificate
--   T5  funding_rounds  AFTER status    write the change to round_status_history
--
-- Every trigger calls a function written in PL/pgSQL. Inside it, NEW is
-- the row being inserted/updated and OLD is the row before an update.
-- RAISE EXCEPTION cancels the whole statement, so nothing is saved.
-- =====================================================================


-- ---------------------------------------------------------------------
-- T1 · Validate an investment before it is saved
--   * the round must be 'raising'
--   * the investment date must be inside the round's dates
--   * the amount must be at least the minimum, unless it is exactly
--     what is left (the last investor may take the remainder)
--   * the amount cannot be more than what is left
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION validate_investment() RETURNS trigger AS $$
DECLARE
  r          funding_rounds%ROWTYPE;
  raised     NUMERIC;
  remaining  NUMERIC;
BEGIN
  SELECT * INTO r FROM funding_rounds WHERE id = NEW.round_id;

  IF r.status <> 'raising' THEN
    RAISE EXCEPTION 'This round is not open for investment.';
  END IF;

  IF NEW.created_at::date NOT BETWEEN r.opens_at AND r.closes_at THEN
    RAISE EXCEPTION 'This round accepts investments from % to %.', r.opens_at, r.closes_at;
  END IF;

  SELECT COALESCE(SUM(amount), 0) INTO raised
  FROM paid_investments
  WHERE round_id = NEW.round_id;
  remaining := r.funding_goal - raised;

  IF NEW.amount > remaining THEN
    RAISE EXCEPTION 'Only % tenge is left in this round.', to_char(remaining, 'FM999,999,999,990');
  END IF;

  IF NEW.amount < r.min_investment AND NEW.amount <> remaining THEN
    RAISE EXCEPTION 'The minimum investment in this round is % tenge.', to_char(r.min_investment, 'FM999,999,999,990');
  END IF;

  RETURN NEW;   -- BEFORE trigger: returning NEW lets the row be saved
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_investments_validate
BEFORE INSERT ON investments
FOR EACH ROW
EXECUTE FUNCTION validate_investment();


-- ---------------------------------------------------------------------
-- T2 · Before a payment becomes successful, make sure the round still
--      has room for it. The round row is locked (FOR UPDATE) first, so
--      two payments arriving at the same moment are checked one after
--      the other and cannot both slip past the goal.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION check_round_capacity() RETURNS trigger AS $$
DECLARE
  inv     investments%ROWTYPE;
  r       funding_rounds%ROWTYPE;
  raised  NUMERIC;
BEGIN
  -- Already successful before this update: nothing new to check
  IF TG_OP = 'UPDATE' AND OLD.status = 'success' THEN
    RETURN NEW;
  END IF;

  SELECT * INTO inv FROM investments WHERE id = NEW.investment_id;
  SELECT * INTO r FROM funding_rounds WHERE id = inv.round_id FOR UPDATE;

  IF r.status <> 'raising' THEN
    RAISE EXCEPTION 'This round is no longer raising. You were not charged.';
  END IF;

  SELECT COALESCE(SUM(amount), 0) INTO raised
  FROM paid_investments
  WHERE round_id = r.id;

  IF raised + inv.amount > r.funding_goal THEN
    RAISE EXCEPTION 'The round filled up before your payment. You were not charged.';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_payments_check_capacity
BEFORE INSERT OR UPDATE OF status ON payments
FOR EACH ROW
WHEN (NEW.status = 'success')
EXECUTE FUNCTION check_round_capacity();


-- ---------------------------------------------------------------------
-- T3 · After a successful payment, mark the round 'funded' if the
--      successful payments now add up to the goal.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION mark_round_funded() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND OLD.status = 'success' THEN
    RETURN NULL;
  END IF;

  UPDATE funding_rounds r
  SET status = 'funded'
  WHERE r.id = (SELECT round_id FROM investments WHERE id = NEW.investment_id)
    AND r.status = 'raising'
    AND (SELECT SUM(amount) FROM paid_investments WHERE round_id = r.id) >= r.funding_goal;

  RETURN NULL;   -- the return value of an AFTER trigger is ignored
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_payments_mark_round_funded
AFTER INSERT OR UPDATE OF status ON payments
FOR EACH ROW
WHEN (NEW.status = 'success')
EXECUTE FUNCTION mark_round_funded();


-- ---------------------------------------------------------------------
-- T4 · After a successful payment, issue the ownership certificate.
--      Number format: ORT-<year>-<payment id>, e.g. ORT-2026-000123.
--      Together with the composite foreign key on certificates, this
--      means: no certificate without a successful payment, and no
--      successful payment without a certificate.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION issue_certificate() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND OLD.status = 'success' THEN
    RETURN NULL;
  END IF;

  INSERT INTO certificates (payment_id, certificate_no, issued_at)
  VALUES (
    NEW.id,
    'ORT-' || to_char(NEW.paid_at, 'YYYY') || '-' || lpad(NEW.id::text, 6, '0'),
    NEW.paid_at
  );

  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_payments_issue_certificate
AFTER INSERT OR UPDATE OF status ON payments
FOR EACH ROW
WHEN (NEW.status = 'success')
EXECUTE FUNCTION issue_certificate();


-- ---------------------------------------------------------------------
-- T5 · Log every status change of a round in round_status_history.
--      The time recorded is the time of the event that caused the change:
--        created            → when the round was created
--        approved/rejected  → when the admin reviewed it
--        funded             → when the last successful payment arrived
--        closed             → the deadline, or now if closed early
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION log_round_status() RETURNS trigger AS $$
DECLARE
  previous  TEXT;          -- NULL when the round is new
  happened  TIMESTAMPTZ;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF OLD.status = NEW.status THEN
      RETURN NULL;   -- the status did not really change
    END IF;
    previous := OLD.status;
  END IF;

  happened := CASE
    WHEN TG_OP = 'INSERT' THEN NEW.created_at
    WHEN NEW.status IN ('raising', 'rejected') THEN COALESCE(NEW.reviewed_at, now())
    WHEN NEW.status = 'funded' THEN
      COALESCE((SELECT MAX(paid_at) FROM paid_investments WHERE round_id = NEW.id), now())
    WHEN NEW.status = 'closed' THEN LEAST(now(), (NEW.closes_at + 1)::timestamptz)
    ELSE now()
  END;

  INSERT INTO round_status_history (round_id, old_status, new_status, changed_at)
  VALUES (NEW.id, previous, NEW.status, happened);

  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_rounds_log_status
AFTER INSERT OR UPDATE OF status ON funding_rounds
FOR EACH ROW
EXECUTE FUNCTION log_round_status();
