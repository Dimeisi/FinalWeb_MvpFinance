// One shared connection pool to PostgreSQL.
// DATABASE_URL looks like: postgres://user:password@host:5432/dbname
const { Pool, types } = require('pg');

// PostgreSQL BIGINT and NUMERIC arrive as strings by default. Our amounts (₸) fit
// safely in a JavaScript number, so convert them to make the API easier to use.
types.setTypeParser(20, (v) => parseInt(v, 10));   // BIGINT
types.setTypeParser(1700, (v) => parseFloat(v));   // NUMERIC

if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL is not set. Copy server/.env.example to server/.env and fill it in.');
  process.exit(1);
}

// Hosted databases (Render, Neon) require SSL; a local database usually does not.
const isLocal = /localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL);

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: isLocal ? false : { rejectUnauthorized: false },
});

module.exports = pool;
