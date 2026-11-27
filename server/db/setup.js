// Creates all tables and fills them with demo data.
// Run with:  npm run db:setup   (inside the server folder)
// WARNING: this deletes all existing data and starts fresh.
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const pool = require('./pool');

const DEMO_PASSWORD = 'demo12345';

async function setup() {
  const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  const companies = JSON.parse(
    fs.readFileSync(path.join(__dirname, '..', '..', 'data', 'companies.json'), 'utf8')
  );
  const hash = await bcrypt.hash(DEMO_PASSWORD, 10);

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(schema);

    // Demo investor that the team can log in with
    const investor = await client.query(
      `INSERT INTO users (role, full_name, email, phone, birth_date, password_hash)
       VALUES ('investor', 'Aigerim Sadykova', 'investor@ules.demo', '+77010000001', '1998-04-12', $1)
       RETURNING id`,
      [hash]
    );
    const investorId = investor.rows[0].id;

    // Every seeded company needs an owner (a business account)
    const companyIds = {};
    for (const c of companies) {
      const email = c.id === 3 ? 'business@ules.demo' : `owner${c.id}@ules.demo`;
      const owner = await client.query(
        `INSERT INTO users (role, full_name, email, phone, birth_date, password_hash)
         VALUES ('business', $1, $2, $3, '1988-01-01', $4) RETURNING id`,
        [`${c.name} owner`, email, `+7701000${String(1000 + c.id)}`, hash]
      );
      const row = await client.query(
        `INSERT INTO companies (owner_id, name, industry, city, stage, tagline, description,
           use_of_funds, funding_goal, valuation, min_investment, raised, investors, founded,
           employees, cover, featured, status, created_at, approved_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$19)
         RETURNING id`,
        [owner.rows[0].id, c.name, c.industry, c.city, c.stage, c.tagline, c.description,
          c.use_of_funds, c.funding_goal, c.valuation, c.min_investment, c.raised, c.investors,
          c.founded, c.employees, c.cover, c.featured, c.status, c.created_at]
      );
      companyIds[c.id] = { id: row.rows[0].id, valuation: c.valuation };
    }

    // Two paid investments so the demo investor's portfolio is not empty
    const demoInvestments = [
      { company: 3, amount: 250000, ref: 'UL-100001', cert: 'ULS-2026-000001' },
      { company: 8, amount: 500000, ref: 'UL-100002', cert: 'ULS-2026-000002' },
    ];
    for (const inv of demoInvestments) {
      const c = companyIds[inv.company];
      await client.query(
        `INSERT INTO investments (investor_id, company_id, amount, equity_pct, status,
           payment_ref, certificate_no, paid_at)
         VALUES ($1, $2, $3, $4, 'paid', $5, $6, now() - interval '5 days')`,
        [investorId, c.id, inv.amount, (inv.amount / c.valuation) * 100, inv.ref, inv.cert]
      );
    }

    await client.query('COMMIT');
    console.log(`Database ready: ${companies.length} companies, demo accounts created.`);
    console.log(`  Investor: investor@ules.demo / ${DEMO_PASSWORD}`);
    console.log(`  Business: business@ules.demo / ${DEMO_PASSWORD}  (owns Bilim Lab)`);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

setup().catch((err) => {
  console.error('Setup failed:', err.message);
  process.exit(1);
});
