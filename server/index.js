// Üles API server.
// Locally it also serves the website itself, so everything runs at http://localhost:3000
const path = require('path');
const fs = require('fs');
const express = require('express');
const cors = require('cors');

const authRoutes = require('./routes/auth');
const companyRoutes = require('./routes/companies');
const investmentRoutes = require('./routes/investments');

const app = express();
const PORT = process.env.PORT || 3000;
const SITE = path.join(__dirname, '..');

// Which websites may call this API from the browser (GitHub Pages + local development)
const allowed = (process.env.FRONTEND_ORIGIN || '').split(',').map((s) => s.trim()).filter(Boolean);
app.use(cors({
  origin: (origin, done) => {
    const ok = !origin || allowed.includes(origin) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
    done(null, ok);
  },
}));
app.use(express.json({ limit: '100kb' }));

// API
app.get('/api/health', (req, res) => res.json({ ok: true }));
app.use('/api/auth', authRoutes);
app.use('/api', companyRoutes);
app.use('/api', investmentRoutes);
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found.' }));

// Website files. Only these folders and the root .html pages are public —
// never the server folder, .env or .git.
for (const dir of ['css', 'js', 'data', 'images']) {
  app.use(`/${dir}`, express.static(path.join(SITE, dir)));
}
const pages = fs.readdirSync(SITE).filter((f) => f.endsWith('.html'));
app.get('/', (req, res) => res.sendFile(path.join(SITE, 'index.html')));
app.get('/:page', (req, res, next) => {
  // Accept both /marketplace.html and /marketplace for page links and login redirects.
  const page = req.params.page.endsWith('.html') ? req.params.page : `${req.params.page}.html`;
  if (!pages.includes(page)) return next();
  res.sendFile(path.join(SITE, page));
});

// Anything that throws ends up here instead of crashing the server
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Something went wrong on the server. Please try again.' });
});

app.listen(PORT, () => console.log(`Üles running at http://localhost:${PORT}`));
