// =====================================================================
// app.js — the ORTAQ server (Node.js + Express + PostgreSQL)
// It serves the API under /api and the website from the web/ folder,
// so everything runs at http://localhost:3000 (website files are in the
// project's main folder, next to server/ and database/)
//
// Routes live in routes/, one file per area:
//   auth.js         register, log in, profile
//   lookups.js      lists for forms (industries, cities, …)
//   companies.js    marketplace, company page, business dashboard
//   investments.js  investing, payments, portfolio, certificates
//   watchlist.js    saved companies
//   admin.js        the admin panel
// =====================================================================

const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');
const { friendlyDbError } = require('./lib/db-errors');

const app = express();
const { forgetAll } = require('./lib/cache');
const { listCompanies, loadStats } = require('./routes/companies');
const PORT = process.env.PORT || 3000;
const SITE = path.join(__dirname, '..');   // the project folder

// Which other websites may call this API from the browser (localhost is always allowed)
const allowed = (process.env.FRONTEND_ORIGIN || '').split(',').map((s) => s.trim()).filter(Boolean);
app.use(cors({
  origin: (origin, done) => {
    done(null, !origin || allowed.includes(origin) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin));
  },
}));
app.use(express.json({ limit: '100kb' }));
// Without a JSON body (or with another Content-Type) req.body is missing:
// use an empty object, so the checks answer 400 "… is required" instead of crashing
app.use((req, res, next) => {
  if (req.body === undefined || req.body === null) req.body = {};
  next();
});

// ---------------------------------------------------------------------
// API
// ---------------------------------------------------------------------
app.get('/api/health', (req, res) => res.json({ ok: true }));

// The server remembers slow answers (lib/cache.js). Any request that may
// change data (POST, PUT, DELETE) makes it forget them once it has finished,
// so the next visitor sees the change, and the common lists are prepared again.
app.use('/api', (req, res, next) => {
  if (req.method !== 'GET') res.on('finish', () => { forgetAll(); prepareCommonAnswers(); });
  next();
});
app.use('/api/auth', require('./routes/auth'));
app.use('/api/lookups', require('./routes/lookups'));
app.use('/api/watchlist', require('./routes/watchlist'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api', require('./routes/companies'));
app.use('/api', require('./routes/investments'));
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found.' }));

// ---------------------------------------------------------------------
// Website. Only these folders and the .html pages are public — never
// server/ (with .env), database/, docs/ or .git.
// "extensions" lets /marketplace work as well as /marketplace.html.
// ---------------------------------------------------------------------
for (const dir of ['css', 'js', 'images', 'admin']) {
  app.use(`/${dir}`, express.static(path.join(SITE, dir), { extensions: ['html'] }));
}
// The pages themselves: /, /marketplace and /marketplace.html
const pages = fs.readdirSync(SITE).filter((file) => file.endsWith('.html'));
app.get('/', (req, res) => res.sendFile(path.join(SITE, 'index.html')));
app.get('/:page', (req, res, next) => {
  const page = req.params.page.endsWith('.html') ? req.params.page : `${req.params.page}.html`;
  if (!pages.includes(page)) return next();
  res.sendFile(path.join(SITE, page));
});

// Anything that throws ends up here instead of crashing the server.
// Errors from database rules (constraints, triggers) get a clear message.
app.use((err, req, res, next) => {
  // The body was not valid JSON (express.json could not read it)
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'The request body must be valid JSON.' });
  }
  const friendly = friendlyDbError(err);
  if (friendly) return res.status(friendly.status).json(friendly.body);
  console.error(err);
  res.status(500).json({ error: 'Something went wrong on the server. Please try again.' });
});

// The answers almost every visitor needs first (home page and the marketplace
// as it opens) are calculated before anyone asks, and again every few minutes,
// so those pages never wait for the database.
function prepareCommonAnswers() {
  Promise.all([
    loadStats(true),
    listCompanies({ status: 'raising', sort: 'progress_desc', limit: 3 }, true),   // home page: "Raising now"
    listCompanies({ status: 'raising', sort: 'recommended', limit: 24 }, true),    // marketplace, first page
  ]).catch((err) => console.error('Could not prepare the common answers:', err.message));
}

app.listen(PORT, () => {
  console.log(`ORTAQ running at http://localhost:${PORT}`);
  prepareCommonAnswers();
  setInterval(prepareCommonAnswers, 4 * 60 * 1000);   // before the saved answers expire (5 min)
});
