// =====================================================================
// db.js — the connection to PostgreSQL, and the database setup.
//
//   npm run db:setup   → builds the whole database: runs database/schema.sql
//                        (tables, indexes, views, triggers), then
//                        database/seed.sql (lookups + sample data).
//                        WARNING: deletes existing data.
//   npm run db:analyze → only updates PostgreSQL's statistics (data stays).
//   app.js             → only uses the shared connection pool.
//
// DATABASE_URL (in server/.env) looks like:
//   postgres://user:password@host:5432/dbname
// =====================================================================

const fs = require('fs');
const path = require('path');
const { Pool, types } = require('pg');

// PostgreSQL sends NUMERIC and BIGINT as text, so they don't lose precision.
// Our amounts (₸ with tiyn) fit safely in a JavaScript number, so convert them.
types.setTypeParser(1700, (v) => parseFloat(v));    // NUMERIC
types.setTypeParser(20, (v) => parseInt(v, 10));    // BIGINT (e.g. COUNT(*))
types.setTypeParser(1082, (v) => v);                // DATE stays "2027-01-15" (no time zone shift)

if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL is not set. Copy server/.env.example to server/.env and fill it in.');
  process.exit(1);
}

// Hosted databases usually require SSL; a local database does not.
const isLocal = /localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL);

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: isLocal ? false : { rejectUnauthorized: false },
  options: '-c timezone=Asia/Almaty',   // dates and "today" in Kazakhstan time
});

module.exports = pool;


// ---------------------------------------------------------------------
// Database setup: schema.sql builds the structure, seed.sql fills it
// ---------------------------------------------------------------------

const DATABASE_DIR = path.join(__dirname, '..', 'database');
const SETUP_FILES = ['schema.sql', 'seed.sql'];

async function setup() {
  const missing = SETUP_FILES.filter((file) => !fs.existsSync(path.join(DATABASE_DIR, file)));
  if (missing.length > 0) {
    throw new Error(`Missing ${missing.join(', ')}. Run "npm run db:generate" first.`);
  }

  const client = await pool.connect();
  const started = Date.now();
  try {
    await client.query('BEGIN');
    for (const file of SETUP_FILES) {
      process.stdout.write(`  ${file} … `);
      const t0 = Date.now();
      await client.query(fs.readFileSync(path.join(DATABASE_DIR, file), 'utf8'));
      console.log(`${((Date.now() - t0) / 1000).toFixed(1)}s`);
    }
    await client.query('COMMIT');
    // Let PostgreSQL count what is in the new tables, so it plans fast queries
    // (without this, a freshly loaded hosted database can be very slow at first)
    await client.query('ANALYZE');

    const { rows } = await client.query(`
      SELECT (SELECT COUNT(*) FROM users)          AS users,
             (SELECT COUNT(*) FROM companies)      AS companies,
             (SELECT COUNT(*) FROM funding_rounds) AS rounds,
             (SELECT COUNT(*) FROM investments)    AS investments,
             (SELECT COUNT(*) FROM payments)       AS payments,
             (SELECT COUNT(*) FROM certificates)   AS certificates`);
    console.log(`Database ready in ${((Date.now() - started) / 1000).toFixed(1)}s:`, rows[0]);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

// "npm run db:setup" runs this file directly → build the database.
// app.js only require()s it → just share the pool, do not reset anything.
// "npm run db:analyze" only refreshes PostgreSQL's statistics (keeps all data).
async function analyzeOnly() {
  const t0 = Date.now();
  await pool.query('ANALYZE');
  console.log(`Statistics updated in ${((Date.now() - t0) / 1000).toFixed(1)}s. No data was changed.`);
  await pool.end();
}

if (require.main === module) {
  const task = process.argv.includes('--analyze') ? analyzeOnly : setup;
  task().catch((err) => {
    console.error('\nSetup failed:', err.message);
    if (err.where) console.error(err.where);
    process.exit(1);
  });
}
