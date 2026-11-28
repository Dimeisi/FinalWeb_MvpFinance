# Üles — Product Specification

> **Üles** (Kazakh *үлес* — "share, stake, one's portion") is a two-sided marketplace where
> Kazakhstan's small and medium businesses raise capital by selling equity, and ordinary people
> invest in them.

Status: **v2: built** · Last updated: 2026-11-27 · Owner: Anushervon Zoirov

---

## 1. Decisions so far

| Topic | Decision |
|---|---|
| Name | **Üles** |
| Structure | Two sides, like hh.kz: **Investors** and **Businesses**. Entry page asks which side you are on. |
| Accounts | Login required for actions. **One role per account** (investor *or* business), chosen at registration. |
| Browsing | Anyone can browse the marketplace and company pages **without logging in**. |
| Listing approval | New listing shows **"Under review"**, then is approved automatically after ~1 minute (simulated review). |
| Investing | Investor picks an amount → redirected to a **payment page** → after successful payment, receives a **PDF ownership certificate**. |
| Data | Fictional Kazakh companies only (no real company names). |
| Languages | English + Russian. |
| Frontend | Plain HTML, CSS and vanilla JavaScript (no React, jQuery or front-end libraries — course rule). |
| Backend | Node.js + Express + PostgreSQL. |
| Hosting | Frontend on **GitHub Pages**; API + database on **Render** (free tier). Local PostgreSQL for development. |

## 2. Brand

### Palette — "Dala" (the steppe at dusk)

| Role | Name | Hex | Used for |
|---|---|---|---|
| Primary | **Ink** | `#1C2B2D` | Text, header, footer, dark surfaces |
| Accent | **Ochre** | `#C08A2E` | Primary buttons, links, highlights, logo mark |
| Background | **Felt** | `#F3EFE6` | Page background (warm off-white of yurt felt) |

Green and red are **not** brand colours — in finance they mean "up/down", so they are reserved for status:

| Status | Colour | Meaning |
|---|---|---|
| Raising | green `#2F7D4F` | Listing open for investment |
| Under review | amber `#B7791F` | Waiting for approval |
| Funded / Closed | grey `#6B7280` | Goal reached or round closed |
| Error | red `#B42318` | Form errors, failed payment |

Dark theme (required feature R2) uses Ink as background and Felt as text; Ochre stays the accent.

### Typography (proposed — both support Cyrillic, needed for Russian)

- Headings: **Source Serif 4** — editorial, trustworthy, not "startup generic"
- Body and UI: **IBM Plex Sans**
- Numbers (₸ amounts, %) use tabular figures so columns line up

## 3. The two sides

The hh.kz analogy the whole site follows:

| hh.kz | Üles |
|---|---|
| Job seekers / Employers | **Investors / Businesses** |
| Vacancy | **Listing** (a company's funding round) |
| Applying to a vacancy | **Investing** in a listing |
| Employer sees applicants | **Business sees its investors** |

The header always shows a switch: **For investors | For businesses**. The chosen side is remembered
in `localStorage`.

## 4. Pages

### Shared
| Page | File | Content |
|---|---|---|
| Entry | `index.html` | Split screen: "I want to invest" / "I want to raise capital". Short explanation of Üles, platform numbers. |
| Log in | `login.html` | Email + password. |
| Register | `register.html` | Name, email, phone, password, date of birth (18+), role (preselected from the side). |
| About & FAQ | `about.html` | Mission, how it works, risk disclosure, FAQ accordion. |

### Investor side
| Page | File | Content | Login? |
|---|---|---|---|
| Marketplace | `marketplace.html` | Company cards built from data; search; filters (industry, city, status); sort; save to watchlist. | No |
| Company page | `company.html?id=…` | Cover, description, use of funds, funding progress, valuation, equity offered, **equity calculator**, "Invest" button. | No (to view) |
| Invest | `invest.html?id=…` | Amount input (min ticket), live equity %, terms checkbox → "Proceed to payment". | Yes |
| Payment (demo) | `payment.html` | Simulated bank page (see §6). | Yes |
| My portfolio | `portfolio.html` | List of my investments, status, equity %, **download certificate (PDF)**. | Yes |
| Watchlist | `watchlist.html` | Saved companies, kept in `localStorage` (course requirement for this feature). Counter shown in the header. | No |

### Business side
| Page | File | Content | Login? |
|---|---|---|---|
| For businesses | `business.html` | Why raise on Üles, how it works (steps), fees, FAQ, "Create listing" call to action. | No |
| Create listing | `listing-new.html` | The main form: company name, industry, city, description, use of funds, funding goal, valuation, minimum investment. Equity offered is **calculated** from goal ÷ valuation. | Yes |
| Dashboard | `dashboard.html` | My listing status (Under review → Raising → Funded), progress bar, list of investors (name, amount, date), total raised. | Yes |

## 5. Key user flows

**Investor**
1. Entry page → "I want to invest" → Marketplace.
2. Filters/searches → opens a company page → uses the calculator.
3. Clicks **Invest** → asked to log in or register if needed.
4. Enters amount → **Proceed to payment** → payment page → **Pay**.
5. Payment succeeds → investment marked *paid* → redirected to Portfolio with a success message →
   **Download certificate (PDF)**.

**Business**
1. Entry page → "I want to raise capital" → For businesses page → Register.
2. Fills **Create listing** → submits → status *Under review*.
3. After ~1 minute it becomes *Raising* and appears in the Marketplace.
4. Dashboard shows investors and progress. When the goal is reached, status becomes *Funded*.

## 6. Payment and ownership certificate

### What we build for the project (demo)

```
Invest page ──► POST /api/investments          (status: pending)
            ──► payment.html?ref=UL-000123      simulated bank page
                 · shows amount, recipient "Üles Escrow (demo)", reference
                 · "Pay" (success) / "Cancel" (failed)
            ──► POST /api/payments/confirm      (status: paid, certificate number issued)
            ──► portfolio.html                  "Download certificate" → GET /api/investments/:id/certificate (PDF)
```

- The payment page is a **fictional bank** ("Üles Pay — demo"). It must **not** copy Kaspi, Halyk or
  any real bank's name or look.
- Recipient details use a **placeholder** number (e.g. `+7 700 000 00 00`), never a real personal number:
  the site is public on GitHub Pages and anyone could see or send money to it.
- The PDF certificate is generated on the server and contains: certificate number, investor name,
  company, amount (₸), equity %, valuation, date, QR/verification code — and a clear watermark
  **"DEMO — not a legal document"**, because a realistic ownership certificate could mislead.

### How it would work for real (after the course)

The planned model — investors pay into an Üles company account, Üles forwards funds to businesses — is
how equity crowdfunding platforms work, but in Kazakhstan it is a **regulated activity** (holding client
money and issuing ownership in companies). A real launch would need:

1. A registered legal entity and a licence/registration as a crowdfunding platform (e.g. under the
   AIFC/AFSA regime) — legal advice required.
2. A merchant agreement with a bank or payment provider (Kaspi Pay, Halyk ePay, Freedom Pay…) — they
   only sign with registered companies.
3. A nominal/escrow account so investor money is kept separate from Üles's own money.
4. Legally valid share transfer: registering new shareholders (for a TOO/LLP, changes to the charter
   and registration with the state register), not just a PDF.

The code is designed so the demo payment page can later be swapped for a real provider's redirect
without changing the rest of the site.

## 7. Data model (PostgreSQL)

```
users
  id              serial PK
  role            text  'investor' | 'business'
  full_name       text
  email           text UNIQUE
  phone           text
  birth_date      date            -- must be 18+
  password_hash   text            -- never store plain passwords
  created_at      timestamptz

companies                         -- one listing per business account (MVP)
  id              serial PK
  owner_id        FK → users.id
  name, industry, city, stage     text
  description     text
  use_of_funds    text
  funding_goal    bigint          -- ₸
  valuation       bigint          -- ₸ (post-money)
  min_investment  bigint          -- ₸
  raised          bigint          -- sum of paid investments
  status          text  'under_review' | 'raising' | 'funded' | 'closed'
  cover_color     text
  created_at, approved_at  timestamptz

investments
  id              serial PK
  investor_id     FK → users.id
  company_id      FK → companies.id
  amount          bigint          -- ₸
  equity_pct      numeric(7,4)    -- amount ÷ valuation × 100, fixed at time of investing
  status          text  'pending' | 'paid' | 'failed'
  payment_ref     text UNIQUE     -- e.g. UL-000123
  certificate_no  text UNIQUE     -- issued when paid
  created_at, paid_at  timestamptz

```

The watchlist is not in the database: the grading rules require it to be saved in `localStorage`,
which also lets visitors save companies without an account.

**Equity maths.** A business sets *funding goal* and *valuation*; equity offered = goal ÷ valuation × 100.
An investor's share = amount ÷ valuation × 100. Example: valuation ₸500M, investment ₸1M → **0.2%**.

## 8. API (Express)

| Method | Path | Who | Purpose |
|---|---|---|---|
| POST | `/api/auth/register` | anyone | Create account |
| POST | `/api/auth/login` | anyone | Returns a token |
| GET | `/api/me` | logged in | Current user |
| GET | `/api/companies` | anyone | List (filters: industry, city, status, q, sort) |
| GET | `/api/companies/:id` | anyone | One company |
| POST | `/api/companies` | business | Create listing (starts *under_review*) |
| GET | `/api/dashboard` | business | My listing + its investors |
| GET | `/api/stats` | anyone | Numbers for the entry page |
| GET | `/api/investments/ref/:ref` | investor | Details for the payment page |
| POST | `/api/investments` | investor | Create *pending* investment |
| POST | `/api/payments/confirm` | investor | Demo payment result → *paid* / *failed* |
| GET | `/api/investments` | investor | My portfolio |
| GET | `/api/investments/:id/certificate` | owner investor | PDF certificate |

Login uses a signed token (JWT) stored in `localStorage` and sent in the `Authorization` header —
this works even though the frontend (github.io) and API (onrender.com) are on different domains.
Passwords are hashed with bcrypt.

## 9. Graded JavaScript features (Midterm 2)

Four members × 2 features = 8. Each member's code is in one file named after them.

| # | Feature | Where | File | Owner |
|---|---|---|---|---|
| R1 | Burger menu | every page | `js/sabina.js` | Sabina |
| R2 | Dark/light theme saved in `localStorage` | every page | `js/sabina.js` | Sabina |
| R3 | Company cards from data + search + filter + "nothing found" | `marketplace.html` | `js/anushervon.js` | Anushervon |
| E1 | Sort cards (amount raised, valuation, name — both directions) | `marketplace.html` | `js/anushervon.js` | Anushervon |
| R4 | Form validation (no reload, message per field, success, clear) — topic check: age 18+ | `register.html` | `js/darkhan.js` | Darkhan |
| E4 | Accordion FAQ | `about.html`, `business.html` | `js/darkhan.js` | Darkhan |
| E2 | Watchlist with header counter, saved | cards, header, `watchlist.html` | `js/assem.js` | Assem |
| E3 | Equity calculator (live `input` event) | `company.html`, `invest.html` | `js/assem.js` | Assem |
| Bonus | R3 data loaded with `fetch` + `async/await` with "Loading…" and error message | `marketplace.html` | `js/anushervon.js` | Anushervon |

Extras not counted for grading: EN/RU language switch, login, payment, PDF certificate.

Course code rules apply to all front-end code: `.js` files with `defer`, no `onclick=""` in HTML,
`const`/`let` (never `var`), `===`, `classList` for show/hide, `textContent` for user text, a comment
above each feature, no Console errors, works at 375px and 1280px.

## 10. Project structure

```
/                     front end (served by GitHub Pages)
├── index.html  marketplace.html  company.html  invest.html  payment.html
├── portfolio.html  watchlist.html  business.html  listing-new.html  dashboard.html
├── login.html  register.html  about.html
├── css/styles.css
├── js/               every page loads all five, in this order
│   ├── translations.js  EN/RU text (shared)
│   ├── anushervon.js    core (server calls, header, cards) + marketplace, company, invest, payment, portfolio
│   ├── darkhan.js          forms, login, register, new listing, dashboard, FAQ
│   ├── sabina.js         burger menu, theme, entry-page numbers
│   └── assem.js         watchlist, equity calculator
├── data/companies.js    12 demo companies (browser fallback + database seed)
├── images/
├── server/           back end (deployed to Render)
│   ├── server.js     all API routes, login tokens, checks, PDF certificate
│   ├── db.js         PostgreSQL connection + `npm run db:setup`
│   ├── schema.sql    tables
│   └── fonts/  package.json
└── docs/SPEC.md
```

## 11. Out of scope (for now)

Admin panel, employee equity/stock options, cap table, document uploads, real payments, email
notifications, secondary market (reselling shares).

## 12. Open items

- [x] Team members: Anushervon, Darkhan, Sabina, Assem.
- [x] Professor confirmed server-side Node packages (express, pg, bcryptjs, jsonwebtoken, pdfkit) are fine.
- [ ] GitHub Pages enabled on the repository (admin: Dimeisi).
- [ ] Each member makes 3+ JavaScript commits from their own account.
