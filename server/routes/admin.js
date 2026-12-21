// =====================================================================
// routes/admin.js — the admin panel API (admin accounts only)
//
// Every query comes from database/queries/admin_queries.sql.
//
//   GET  /api/admin/overview              numbers and charts for the overview page
//   GET  /api/admin/investments           live list of investments
//   GET  /api/admin/rounds                rounds by status (paged)
//   GET  /api/admin/rounds/:id            one round: details, history, investors
//   POST /api/admin/rounds/:id/approve    approve a round under review
//   POST /api/admin/rounds/:id/reject     reject it
//   POST /api/admin/rounds/close-expired  close raising rounds past their deadline
//   GET  /api/admin/users                 users (paged, search, sort)
//   GET  /api/admin/users/:id             one user with investments and referrals
//   POST /api/admin/users/:id/active      deactivate / reactivate a user
//   GET  /api/admin/companies             companies (paged)
//   POST /api/admin/companies             add a company (a card on the marketplace)
//   DELETE /api/admin/companies/:id       delete a company that has no investments
//   GET  /api/admin/insights              the "one query per SQL topic" page
//   GET  /api/admin/lookups               industries and statuses for filters
// =====================================================================

const crypto = require('crypto');
const express = require('express');
const bcrypt = require('bcryptjs');
const pool = require('../db');
const { validatePerson, validateCompany, validateRound, hasErrors, toId } = require('../lib/validate');
const { adminOnly } = require('../middleware/auth');
const { loadQueries } = require('../lib/queries');
const { friendlyDbError } = require('../lib/db-errors');

const router = express.Router();
const Q = loadQueries('admin_queries.sql');
router.use(adminOnly);

const run = async (name, params = []) => (await pool.query(Q[name].sql, params)).rows;
const orNull = (v) => (v === undefined || v === '' ? null : String(v));
const paging = (query, max = 100) => ({
  limit: Math.min(Math.max(Number(query.limit) || 25, 1), max),
  offset: Math.max(Number(query.offset) || 0, 0),
});

router.get('/overview', async (req, res) => {
  const [kpis, months, industries, regions, methods, statuses, latest] = await Promise.all([
    run('kpis'), run('revenue_by_month'), run('revenue_by_industry'), run('invested_by_region'),
    run('payment_methods'), run('rounds_by_status'), run('live_investments', [null, 8]),
  ]);
  res.json({ kpis: kpis[0], months, industries, regions, methods, statuses, latest });
});

router.get('/investments', async (req, res) => {
  const status = ['success', 'pending', 'failed'].includes(req.query.status) ? req.query.status : null;
  res.json({ investments: await run('live_investments', [status, paging(req.query, 200).limit]) });
});

router.get('/rounds', async (req, res) => {
  const { limit, offset } = paging(req.query);
  const status = orNull(req.query.status);
  const q = orNull(req.query.q);
  const [rounds, count] = await Promise.all([run('rounds_list', [status, q, limit, offset]), run('rounds_count', [status, q])]);
  res.json({ rounds, total: count[0].total });
});

router.post('/rounds/close-expired', async (req, res) => {
  const closed = await run('close_expired_rounds');
  res.json({ closed: closed.length });
});

router.get('/rounds/:id', async (req, res) => {
  const id = toId(req.params.id);
  if (id === null) return res.status(404).json({ error: 'Not found.' });
  const [round, history, investors] = await Promise.all([run('round_detail', [id]), run('round_history', [id]), run('round_investors', [id])]);
  if (round.length === 0) return res.status(404).json({ error: 'Round not found.' });
  res.json({ round: round[0], history, investors });
});

router.post('/rounds/:id/approve', async (req, res) => {
  const id = toId(req.params.id);
  if (id === null) return res.status(404).json({ error: 'Not found.' });
  const done = await run('approve_round', [id, req.user.id]);
  if (done.length === 0) return res.status(400).json({ error: 'Only rounds under review can be approved.' });
  res.json({ ok: true });
});

router.post('/rounds/:id/reject', async (req, res) => {
  const id = toId(req.params.id);
  if (id === null) return res.status(404).json({ error: 'Not found.' });
  const done = await run('reject_round', [id, req.user.id]);
  if (done.length === 0) return res.status(400).json({ error: 'Only rounds under review can be rejected.' });
  res.json({ ok: true });
});

router.get('/users', async (req, res) => {
  const { limit, offset } = paging(req.query);
  const role = orNull(req.query.role);
  const q = orNull(req.query.q);
  const sort = ['newest', 'invested', 'name'].includes(req.query.sort) ? req.query.sort : 'newest';
  const [users, count] = await Promise.all([run('users_list', [role, q, sort, limit, offset]), run('users_count', [role, q])]);
  res.json({ users, total: count[0].total });
});

router.get('/users/:id', async (req, res) => {
  const id = toId(req.params.id);
  if (id === null) return res.status(404).json({ error: 'Not found.' });
  const [user, investments, referrals, company] = await Promise.all([
    run('user_detail', [id]), run('user_investments', [id]), run('user_referrals', [id]), run('user_company', [id]),
  ]);
  if (user.length === 0) return res.status(404).json({ error: 'User not found.' });
  res.json({ user: user[0], investments, referrals, company: company[0] || null });
});

router.post('/users/:id/active', async (req, res) => {
  const id = toId(req.params.id);
  if (id === null) return res.status(404).json({ error: 'Not found.' });
  const done = await run('set_user_active', [id, req.body.active === true]);
  if (done.length === 0) return res.status(400).json({ error: 'Admin accounts cannot be changed here.' });
  res.json(done[0]);
});

router.get('/companies', async (req, res) => {
  const { limit, offset } = paging(req.query);
  const industry = orNull(req.query.industry);
  const q = orNull(req.query.q);
  const [companies, count] = await Promise.all([run('companies_list', [industry, q, limit, offset]), run('companies_count', [industry, q])]);
  res.json({ companies, total: count[0].total });
});

// ---------------------------------------------------------------------
// Add and delete companies (the cards on the marketplace)
// ---------------------------------------------------------------------

const EMAIL_RE = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/;

// POST /api/admin/companies — the admin adds a company for a founder.
// One transaction creates three rows: the founder's business account,
// the company, and its first round. The round is approved at once
// (under_review → raising), so the card appears on the marketplace.
router.post('/companies', async (req, res) => {
  const body = req.body || {};
  // The founder's fields are sent as founder_first_name, founder_email, …
  const founder = validatePerson({
    first_name: body.founder_first_name,
    last_name: body.founder_last_name,
    phone: body.founder_phone,
    birth_date: body.founder_birth_date,
  });
  const founderEmail = String(body.founder_email || '').trim().toLowerCase();
  const company = validateCompany(body);
  const round = validateRound(body);

  const errors = { ...company.errors, ...round.errors };
  for (const [field, message] of Object.entries(founder.errors)) errors[`founder_${field}`] = message;
  if (!EMAIL_RE.test(founderEmail)) errors.founder_email = 'Enter an email like name@mail.kz.';
  if (hasErrors(errors)) {
    const first = Object.values(errors)[0];
    return res.status(400).json({ error: first, fields: errors });
  }

  // The founder gets a random password nobody knows. The account exists so
  // the company has an owner; logging in as the founder is not part of the demo.
  const passwordHash = await bcrypt.hash(crypto.randomBytes(16).toString('hex'), 10);
  const f = founder.data;
  const c = company.data;
  const r = round.data;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const owner = await client.query(
      `INSERT INTO users (role, first_name, last_name, email, phone, birth_date, password_hash)
       VALUES ('business', $1, $2, $3, $4, $5, $6)
       RETURNING id`,
      [f.first_name, f.last_name, founderEmail, f.phone, f.birth_date, passwordHash]
    );
    const created = await client.query(
      `INSERT INTO companies (owner_id, name, industry, city_id, tagline, description, founded_year, employees)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING id, name`,
      [owner.rows[0].id, c.name, c.industry, c.city_id, c.tagline, c.description, c.founded_year, c.employees]
    );
    const companyId = created.rows[0].id;
    const roundRow = await client.query(
      `INSERT INTO funding_rounds (company_id, round_number, stage, use_of_funds, funding_goal, valuation,
                                   min_investment, opens_at, closes_at)
       VALUES ($1, 1, $2, $3, $4, $5, $6, CURRENT_DATE, CURRENT_DATE + $7::int)
       RETURNING id`,
      [companyId, r.stage, r.use_of_funds, r.funding_goal, r.valuation, r.min_investment, r.duration_days]
    );
    // The same query the "Approve" button uses
    await client.query(Q.approve_round.sql, [roundRow.rows[0].id, req.user.id]);
    await client.query('COMMIT');
    res.status(201).json({ company: created.rows[0] });
  } catch (err) {
    await client.query('ROLLBACK');
    // A founder email or phone that already exists: the database message is
    // about "email"/"phone", but on this form those fields are founder_email, …
    const friendly = friendlyDbError(err);
    if (friendly && friendly.body.fields) {
      const fields = {};
      for (const [name, message] of Object.entries(friendly.body.fields)) {
        fields[['email', 'phone', 'birth_date'].includes(name) ? `founder_${name}` : name] = message;
      }
      return res.status(friendly.status).json({ error: Object.values(fields)[0], fields });
    }
    throw err;   // app.js turns other database errors into clear messages
  } finally {
    client.release();
  }
});

// DELETE /api/admin/companies/:id
//   204 deleted · 404 no such company · 409 it has investments.
// Money records are never deleted, so a company that people invested in
// stays (the database also refuses it: ON DELETE RESTRICT).
router.delete('/companies/:id', async (req, res) => {
  const id = toId(req.params.id);
  if (id === null) return res.status(404).json({ error: 'Company not found.' });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const found = await client.query('SELECT id FROM companies WHERE id = $1 FOR UPDATE', [id]);
    if (found.rowCount === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Company not found.' });
    }
    const invested = await client.query(
      `SELECT COUNT(*) AS total
       FROM investments i
       JOIN funding_rounds r ON r.id = i.round_id
       WHERE r.company_id = $1`,
      [id]
    );
    if (invested.rows[0].total > 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: 'This company has investments and cannot be deleted.' });
    }
    // Rounds first (their status history goes with them), then the company
    // (its watchlist rows go with it). The founder's account stays.
    await client.query('DELETE FROM funding_rounds WHERE company_id = $1', [id]);
    await client.query('DELETE FROM companies WHERE id = $1', [id]);
    await client.query('COMMIT');
    res.status(204).end();
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
});

// Each insight is returned with its title, topics and the SQL text itself,
// so the admin page can show the query next to its result.
const INSIGHTS = ['top_investors', 'companies_above_average', 'watched_never_invested', 'food_and_tech_investors',
  'recent_activity', 'referral_leaders', 'round_growth', 'regions_coverage', 'sleeping_investors', 'fee_promo_effect'];

router.get('/insights', async (req, res) => {
  const results = await Promise.all(INSIGHTS.map(async (name) => {
    const started = Date.now();
    const rows = await run(name);
    return { name, title: Q[name].title, topics: Q[name].topics, sql: Q[name].sql, rows, ms: Date.now() - started };
  }));
  res.json({ insights: results });
});

router.get('/lookups', async (req, res) => {
  const [industries, statuses] = await Promise.all([
    pool.query('SELECT code, name_en FROM industries ORDER BY name_en'),
    pool.query('SELECT code, name FROM round_statuses'),
  ]);
  res.json({ industries: industries.rows, statuses: statuses.rows });
});

module.exports = router;
