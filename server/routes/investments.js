// Investing: create a pending investment, demo payment, portfolio, PDF certificate.
const express = require('express');
const pool = require('../db/pool');
const { requireAuth } = require('../auth');
const { writeCertificate } = require('../certificate');

const router = express.Router();
const investorOnly = requireAuth('investor');

// POST /api/investments  { company_id, amount }  → pending investment + payment reference
router.post('/investments', investorOnly, async (req, res) => {
  const companyId = Number(req.body.company_id);
  const amount = Number(req.body.amount);
  if (!Number.isInteger(amount) || amount <= 0) {
    return res.status(400).json({ error: 'Enter the amount in whole tenge.' });
  }

  const result = await pool.query('SELECT * FROM companies WHERE id = $1', [companyId]);
  const company = result.rows[0];
  if (!company) return res.status(404).json({ error: 'Company not found.' });
  if (company.status !== 'raising') return res.status(400).json({ error: 'This company is not raising money right now.' });

  const remaining = company.funding_goal - company.raised;
  if (amount < company.min_investment) {
    return res.status(400).json({ error: `The minimum investment is ₸${company.min_investment.toLocaleString('en-US')}.` });
  }
  if (amount > remaining) {
    return res.status(400).json({ error: `Only ₸${remaining.toLocaleString('en-US')} is left in this round.` });
  }

  const equity = (amount / company.valuation) * 100;
  // Reference shown on the payment page, e.g. UL-483920
  const ref = `UL-${Date.now().toString().slice(-6)}${Math.floor(Math.random() * 90 + 10)}`;
  const inserted = await pool.query(
    `INSERT INTO investments (investor_id, company_id, amount, equity_pct, payment_ref)
     VALUES ($1, $2, $3, $4, $5) RETURNING id, payment_ref`,
    [req.user.id, company.id, amount, equity, ref]
  );
  res.status(201).json({ investment: inserted.rows[0] });
});

// GET /api/investments/ref/:ref — details for the payment page (own investments only)
router.get('/investments/ref/:ref', investorOnly, async (req, res) => {
  const result = await pool.query(
    `SELECT i.id, i.amount, i.equity_pct, i.status, i.payment_ref, c.name AS company_name, c.id AS company_id
     FROM investments i JOIN companies c ON c.id = i.company_id
     WHERE i.payment_ref = $1 AND i.investor_id = $2`,
    [req.params.ref, req.user.id]
  );
  if (result.rowCount === 0) return res.status(404).json({ error: 'Payment not found.' });
  res.json({ investment: result.rows[0] });
});

// POST /api/payments/confirm  { ref, success }
// In real life the bank calls this after the payment. In the demo, the payment page does.
router.post('/payments/confirm', investorOnly, async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    // FOR UPDATE locks the row so the same payment cannot be confirmed twice at once
    const found = await client.query(
      `SELECT i.*, c.funding_goal, c.raised FROM investments i JOIN companies c ON c.id = i.company_id
       WHERE i.payment_ref = $1 AND i.investor_id = $2 FOR UPDATE OF i, c`,
      [req.body.ref, req.user.id]
    );
    const inv = found.rows[0];
    if (!inv) { await client.query('ROLLBACK'); return res.status(404).json({ error: 'Payment not found.' }); }
    if (inv.status !== 'pending') { await client.query('ROLLBACK'); return res.status(400).json({ error: 'This payment is already finished.' }); }

    if (req.body.success !== true) {
      await client.query(`UPDATE investments SET status = 'failed' WHERE id = $1`, [inv.id]);
      await client.query('COMMIT');
      return res.json({ status: 'failed' });
    }
    if (inv.raised + inv.amount > inv.funding_goal) {
      await client.query(`UPDATE investments SET status = 'failed' WHERE id = $1`, [inv.id]);
      await client.query('COMMIT');
      return res.status(400).json({ error: 'The round filled up before your payment. You were not charged.' });
    }

    const certificateNo = `ULS-${new Date().getFullYear()}-${String(inv.id).padStart(6, '0')}`;
    await client.query(
      `UPDATE investments SET status = 'paid', paid_at = now(), certificate_no = $2 WHERE id = $1`,
      [inv.id, certificateNo]
    );
    await client.query(
      `UPDATE companies SET raised = raised + $2, investors = investors + 1,
         status = CASE WHEN raised + $2 >= funding_goal THEN 'funded' ELSE status END
       WHERE id = $1`,
      [inv.company_id, inv.amount]
    );
    await client.query('COMMIT');
    res.json({ status: 'paid', investment_id: inv.id, certificate_no: certificateNo });
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
});

// GET /api/investments — the investor's portfolio
router.get('/investments', investorOnly, async (req, res) => {
  const result = await pool.query(
    `SELECT i.id, i.amount, i.equity_pct, i.status, i.payment_ref, i.certificate_no, i.created_at, i.paid_at,
            c.id AS company_id, c.name AS company_name, c.industry, c.city, c.cover, c.status AS company_status
     FROM investments i JOIN companies c ON c.id = i.company_id
     WHERE i.investor_id = $1 AND i.status <> 'failed'
     ORDER BY i.created_at DESC`,
    [req.user.id]
  );
  res.json({ investments: result.rows });
});

// GET /api/investments/:id/certificate — PDF ownership certificate (demo)
router.get('/investments/:id/certificate', investorOnly, async (req, res) => {
  const result = await pool.query(
    `SELECT i.*, c.name AS company_name, c.city, c.valuation, u.full_name
     FROM investments i
     JOIN companies c ON c.id = i.company_id
     JOIN users u ON u.id = i.investor_id
     WHERE i.id = $1 AND i.investor_id = $2 AND i.status = 'paid'`,
    [Number(req.params.id), req.user.id]
  );
  if (result.rowCount === 0) return res.status(404).json({ error: 'Certificate not found.' });

  const inv = result.rows[0];
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="Ules-certificate-${inv.certificate_no}.pdf"`);
  writeCertificate(inv, res);
});

module.exports = router;
