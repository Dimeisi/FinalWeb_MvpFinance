// Company listings: browse, view one, create (business), business dashboard, platform stats.
const express = require('express');
const pool = require('../db/pool');
const { requireAuth } = require('../auth');
const { validateListing } = require('../validate');

const router = express.Router();

const COVERS = ['wheat', 'sage', 'slate', 'clay', 'plum', 'moss'];

// Simulated review: listings waiting longer than one minute are approved automatically.
async function approvePending() {
  await pool.query(
    `UPDATE companies SET status = 'raising', approved_at = now()
     WHERE status = 'under_review' AND created_at < now() - interval '1 minute'`
  );
}

// Sorting options the browser may ask for → safe SQL (never put user text into SQL directly)
const SORTS = {
  newest: 'created_at DESC',
  raised_desc: 'raised DESC',
  raised_asc: 'raised ASC',
  valuation_desc: 'valuation DESC',
  valuation_asc: 'valuation ASC',
  name_asc: 'name ASC',
  name_desc: 'name DESC',
  progress_desc: '(raised::float / funding_goal) DESC',
};

// GET /api/companies?q=&industry=&city=&status=&sort=
router.get('/companies', async (req, res) => {
  await approvePending();

  // Build the WHERE clause from the filters. Values go in `params` ($1, $2, …),
  // so user input is never pasted into the SQL text (prevents SQL injection).
  const where = ["status <> 'under_review'"];
  const params = [];
  if (req.query.q) {
    params.push(`%${req.query.q}%`);
    const n = params.length;
    where.push(`(name ILIKE $${n} OR tagline ILIKE $${n} OR description ILIKE $${n})`);
  }
  for (const field of ['industry', 'city', 'status']) {
    if (req.query[field]) {
      params.push(req.query[field]);
      where.push(`${field} = $${params.length}`);
    }
  }

  const order = SORTS[req.query.sort] || 'featured DESC, created_at DESC';
  const result = await pool.query(
    `SELECT * FROM companies WHERE ${where.join(' AND ')} ORDER BY ${order}`,
    params
  );
  res.json({ companies: result.rows });
});

// GET /api/stats — numbers for the entry page
router.get('/stats', async (req, res) => {
  await approvePending();
  const result = await pool.query(
    `SELECT COUNT(*) FILTER (WHERE status = 'raising')::int AS raising,
            COALESCE(SUM(raised), 0)::bigint                AS total_raised,
            COALESCE(SUM(investors), 0)::int                AS investors
     FROM companies WHERE status <> 'under_review'`
  );
  res.json(result.rows[0]);
});

// GET /api/companies/:id
router.get('/companies/:id', async (req, res) => {
  await approvePending();
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(404).json({ error: 'Company not found.' });

  const result = await pool.query('SELECT * FROM companies WHERE id = $1', [id]);
  if (result.rowCount === 0) return res.status(404).json({ error: 'Company not found.' });
  res.json({ company: result.rows[0] });
});

// POST /api/companies — a business creates its listing
router.post('/companies', requireAuth('business'), async (req, res) => {
  const { data, errors } = validateListing(req.body);
  if (Object.keys(errors).length > 0) return res.status(400).json({ error: 'Check the form.', fields: errors });

  const existing = await pool.query('SELECT id FROM companies WHERE owner_id = $1', [req.user.id]);
  if (existing.rowCount > 0) return res.status(409).json({ error: 'Your account already has a listing.' });

  const cover = COVERS[Math.floor(Math.random() * COVERS.length)];
  const result = await pool.query(
    `INSERT INTO companies (owner_id, name, industry, city, stage, tagline, description, use_of_funds,
       funding_goal, valuation, min_investment, founded, employees, cover)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING *`,
    [req.user.id, data.name, data.industry, data.city, data.stage, data.tagline, data.description,
      data.use_of_funds, data.funding_goal, data.valuation, data.min_investment, data.founded,
      data.employees, cover]
  );
  res.status(201).json({ company: result.rows[0] });
});

// GET /api/dashboard — the business's own listing and who invested in it
router.get('/dashboard', requireAuth('business'), async (req, res) => {
  await approvePending();
  const company = await pool.query('SELECT * FROM companies WHERE owner_id = $1', [req.user.id]);
  if (company.rowCount === 0) return res.json({ company: null, investments: [] });

  const investments = await pool.query(
    `SELECT i.id, i.amount, i.equity_pct, i.paid_at, u.full_name
     FROM investments i JOIN users u ON u.id = i.investor_id
     WHERE i.company_id = $1 AND i.status = 'paid'
     ORDER BY i.paid_at DESC`,
    [company.rows[0].id]
  );
  res.json({ company: company.rows[0], investments: investments.rows });
});

module.exports = router;
