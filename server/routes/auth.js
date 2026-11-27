// Register, log in, and "who am I".
const express = require('express');
const bcrypt = require('bcryptjs');
const pool = require('../db/pool');
const { createToken, requireAuth } = require('../auth');
const { validateRegistration } = require('../validate');

const router = express.Router();

// The fields of a user that are safe to send to the browser (never the password hash)
const PUBLIC_USER = 'id, role, full_name, email, phone';

router.post('/register', async (req, res) => {
  const { data, errors } = validateRegistration(req.body);
  if (Object.keys(errors).length > 0) return res.status(400).json({ error: 'Check the form.', fields: errors });

  const taken = await pool.query('SELECT 1 FROM users WHERE email = $1', [data.email]);
  if (taken.rowCount > 0) {
    return res.status(409).json({ error: 'Check the form.', fields: { email: 'An account with this email already exists.' } });
  }

  const hash = await bcrypt.hash(data.password, 10);
  const result = await pool.query(
    `INSERT INTO users (role, full_name, email, phone, birth_date, password_hash)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING ${PUBLIC_USER}`,
    [data.role, data.full_name, data.email, data.phone, data.birth_date, hash]
  );
  const user = result.rows[0];
  res.status(201).json({ token: createToken(user), user });
});

router.post('/login', async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');

  const result = await pool.query(`SELECT ${PUBLIC_USER}, password_hash FROM users WHERE email = $1`, [email]);
  const row = result.rows[0];
  // Same message whether the email or the password is wrong, so nobody can test which emails exist
  if (!row || !(await bcrypt.compare(password, row.password_hash))) {
    return res.status(401).json({ error: 'Wrong email or password.' });
  }

  delete row.password_hash;
  res.json({ token: createToken(row), user: row });
});

router.get('/me', requireAuth(), async (req, res) => {
  const result = await pool.query(`SELECT ${PUBLIC_USER} FROM users WHERE id = $1`, [req.user.id]);
  if (result.rowCount === 0) return res.status(404).json({ error: 'Account not found.' });
  res.json({ user: result.rows[0] });
});

module.exports = router;
