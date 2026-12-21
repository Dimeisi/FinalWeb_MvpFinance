// =====================================================================
// anushervon.js — owner: Anushervon
//
// Graded features:
//   R3   · Company cards loaded from the server (fetch + async/await),
//          search, industry and status filter, "nothing found" message,
//          "Loading…" and an error message           → marketplace.html
//   Sort · Sort the cards (recommended, newest, raised, valuation,
//          progress, name — both ways)                → marketplace.html
//
// Also the core that every page needs:
//   1. Talking to the server (api) and remembering who is logged in
//   2. Small helpers (money format, el, showNotice, …)
//   3. Header (menu depends on the role), footer, account area
//   4. Company cards
//   5. Pages: marketplace, company, portfolio, raise
//
// Script order on every page (all with defer):
//   translations.js → anushervon.js → darkhan.js → sabina.js → assem.js
// Each file only DEFINES functions at the top level. assem.js (loaded
// last) starts everything when the page has loaded: the header first,
// then the page's own start function, chosen by <body data-page="…">.
// =====================================================================


// =====================================================================
// 1. Server and login session
// =====================================================================

// Where the server lives:
// - opened from the server itself (localhost:3000)   → same address, so ""
// - opened from a file or VS Code Live Server (5500) → the local server
// - opened from GitHub Pages (the online copy)       → the Render server
const RENDER_URL = 'https://ortaq-api-e7dy.onrender.com';
const IS_LIVE_SERVER = location.port === '5500' || location.port === '5501';
const API_BASE = location.hostname.endsWith('github.io')
  ? RENDER_URL
  : location.protocol === 'file:' || IS_LIVE_SERVER ? 'http://localhost:3000' : '';

const TOKEN_KEY = 'ortaq-token';
const USER_KEY = 'ortaq-user';

function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

function getUser() {
  const saved = localStorage.getItem(USER_KEY);
  return saved ? JSON.parse(saved) : null;
}

function saveSession(token, user) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

// An error from the server. `fields` holds per-field messages from form checks.
class ApiError extends Error {
  constructor(message, status, fields) {
    super(message);
    this.status = status;
    this.fields = fields || {};
  }
}

// The free online server sleeps when nobody visits and needs up to a minute
// to wake up. If any answer takes longer than 5 seconds, a small note at the
// bottom of the screen says so, so the page does not look broken.
let requestsWaiting = 0;
let slowTimer = null;

function startWaiting() {
  requestsWaiting += 1;
  if (requestsWaiting === 1) {
    slowTimer = setTimeout(() => {
      const note = el('p', 'slow-note', t('common.slow'));
      note.id = 'slow-note';
      note.setAttribute('role', 'status');
      document.body.append(note);
    }, 5000);
  }
}

function stopWaiting() {
  requestsWaiting -= 1;
  if (requestsWaiting === 0) {
    clearTimeout(slowTimer);
    document.getElementById('slow-note')?.remove();
  }
}

// Send a request to the server and return the JSON answer.
// Example: const data = await api('/api/companies');
async function api(path, options = {}) {
  const headers = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let response;
  startWaiting();
  try {
    response = await fetch(API_BASE + path, {
      method: options.method || 'GET',
      headers,
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    // fetch only throws when the server cannot be reached at all
    throw new ApiError(t('error.network'), 0);
  } finally {
    stopWaiting();
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    // Token expired or invalid: forget it so the header shows "Log in" again
    if (response.status === 401) clearSession();
    throw new ApiError(data.error || t('error.generic'), response.status, data.fields);
  }
  return data;
}
// Download a file (the PDF certificate) that needs the login token.
async function downloadFile(path, fileName) {
  const response = await fetch(API_BASE + path, {
    headers: { Authorization: `Bearer ${getToken()}` },
  });
  if (!response.ok) throw new ApiError(t('error.generic'), response.status);

  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}


// =====================================================================
// 2. Small helpers
// =====================================================================

// Icons used in the header and on cards. sabina.js adds menu/close, assem.js adds sun/moon.
const ICONS = {
  heart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/></svg>',
};

function locale() {
  return getLanguage() === 'ru' ? 'ru-RU' : 'en-US';
}

// ₸1.5B / ₸1,5 млрд — short form for cards
function moneyShort(amount) {
  const number = new Intl.NumberFormat(locale(), { notation: 'compact', maximumFractionDigits: 1 }).format(amount);
  return `₸${number}`;
}

// ₸250,000 / ₸250 000 — full form for forms and receipts
function moneyFull(amount) {
  return `₸${new Intl.NumberFormat(locale(), { maximumFractionDigits: 0 }).format(amount)}`;
}

function percent(value, digits = 1) {
  return `${new Intl.NumberFormat(locale(), { maximumFractionDigits: digits }).format(value)}%`;
}

function formatDate(value) {
  const dateLocale = getLanguage() === 'ru' ? 'ru-RU' : 'en-GB';
  return new Date(value).toLocaleDateString(dateLocale, { day: 'numeric', month: 'short', year: 'numeric' });
}

// Read a parameter from the address, e.g. company.html?id=3 → getParam('id') = "3"
function getParam(name) {
  return new URLSearchParams(location.search).get(name);
}

// Create an element with a class and text in one line
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

// The file name of the current page, e.g. "marketplace.html"
function currentPage() {
  return location.pathname.split('/').pop() || 'index.html';
}

// Show a message above a form or list. type: "error" | "success" | ""
function showNotice(container, message, type) {
  container.replaceChildren();
  if (!message) return;
  const notice = el('div', `notice${type ? ' notice-' + type : ''}`, message);
  notice.setAttribute('role', type === 'error' ? 'alert' : 'status');
  container.append(notice);
}

// A small box with a big number and a label (portfolio and dashboard)
function summaryCard(value, label) {
  const card = el('div', 'panel');
  card.append(el('strong', '', value), el('span', '', label));
  return card;
}

// For pages that need a logged-in user. Sends visitors to the login page,
// or shows a message if the account has the wrong role. Returns the user or null.
function requireUser(role) {
  const user = getUser();
  if (!user) {
    location.href = `login.html?next=${encodeURIComponent(currentPage() + location.search)}`;
    return null;
  }
  if (role && user.role !== role) {
    const main = document.querySelector('main');
    const box = el('div', 'container');
    box.append(el('div', 'notice', t(role === 'investor' ? 'auth.investorOnly' : 'auth.businessOnly')));
    main.replaceChildren(box);
    return null;
  }
  return user;
}


// =====================================================================
// 3. Header, footer, account
// There is one public site. The menu changes after login:
// guests see Invest / Raise, investors see their portfolio,
// businesses see their dashboard.
// =====================================================================

const NAV = {
  guest: [
    { href: 'marketplace.html', key: 'nav.invest' },
    { href: 'raise.html', key: 'nav.raise' },
    { href: 'index.html#how', key: 'nav.how' },
  ],
  investor: [
    { href: 'marketplace.html', key: 'nav.explore' },
    { href: 'watchlist.html', key: 'nav.watchlist' },
    { href: 'portfolio.html', key: 'nav.portfolio' },
  ],
  business: [
    { href: 'dashboard.html', key: 'nav.dashboard' },
    { href: 'listing-new.html', key: 'nav.myListing' },
    { href: 'raise.html', key: 'nav.raise' },
  ],
  admin: [
    { href: 'admin/index.html', key: 'nav.admin' },
    { href: 'marketplace.html', key: 'nav.explore' },
  ],
};

// "guest", "investor", "business" or "admin"
function getRole() {
  const user = getUser();
  return user ? user.role : 'guest';
}

// The header is the same on every page, so it is built here instead of
// being copied into 12 HTML files. The template holds only our own text.
function renderHeader() {
  const header = document.createElement('header');
  header.className = 'site-header';
  header.innerHTML = `
    <a class="skip-link" href="#main">${t('header.skip')}</a>
    <div class="container header-inner">
      <a class="brand" href="index.html" aria-label="ORTAQ — ${t('nav.home')}"><img src="images/favicon.svg" alt="" width="30" height="30"><span class="brand-name">ORTAQ</span></a>
      <nav class="main-nav" id="main-nav" aria-label="${t('nav.mainLabel')}"><ul id="nav-links"></ul></nav>
      <div class="header-tools">
        <a class="icon-btn" href="watchlist.html" id="watch-link" aria-label="${t('nav.watchlist')}">
          ${ICONS.heart}<span class="watch-count hidden" id="watch-count">0</span>
        </a>
        <button class="icon-btn" type="button" id="lang-toggle" aria-label="${t('header.langButton')}: ${t('header.language')}">${t('header.langButton')}</button>
        <button class="icon-btn" type="button" id="theme-toggle" aria-label="${t('header.theme')}"></button>
        <div class="account" id="account"></div>
        <button class="icon-btn burger" type="button" id="burger" aria-controls="main-nav" aria-expanded="false" aria-label="${t('header.menu')}">${ICONS.menu}</button>
      </div>
    </div>`;
  document.body.prepend(header);
  const main = document.querySelector('main');
  if (main && !main.id) main.id = 'main';   // target of the skip link
  renderNav();
}

// Menu links for the current role (drawn again when the language changes)
function renderNav() {
  const list = document.getElementById('nav-links');
  const page = currentPage();
  list.replaceChildren();
  for (const item of NAV[getRole()]) {
    const link = el('a', '', t(item.key));
    link.href = item.href;
    if (item.href === page) link.setAttribute('aria-current', 'page');
    const li = document.createElement('li');
    li.append(link);
    list.append(li);
  }
  // Only investors have a watchlist, so only they see the heart
  document.getElementById('watch-link').classList.toggle('hidden', getRole() !== 'investor');
}

// Elements marked data-for="guest business" are shown only to those roles,
// e.g. "Create a business account" is hidden from someone already logged in.
function applyRoleVisibility() {
  const role = getRole();
  document.querySelectorAll('[data-for]').forEach((element) => {
    element.classList.toggle('hidden', !element.dataset.for.split(' ').includes(role));
  });
}

function renderFooter() {
  const footer = document.createElement('footer');
  footer.className = 'site-footer';
  footer.innerHTML = `
    <div class="container">
      <div class="footer-inner">
        <div class="footer-about">
          <a class="brand" href="index.html"><img src="images/favicon.svg" alt="" width="30" height="30">ORTAQ</a>
          <p data-i18n="footer.about">${t('footer.about')}</p>
        </div>
        <div>
          <h2 class="footer-title" data-i18n="nav.investors">${t('nav.investors')}</h2>
          <ul>
            <li><a href="marketplace.html" data-i18n="nav.explore">${t('nav.explore')}</a></li>
            <li><a href="watchlist.html" data-i18n="nav.watchlist">${t('nav.watchlist')}</a></li>
            <li><a href="portfolio.html" data-i18n="nav.portfolio">${t('nav.portfolio')}</a></li>
          </ul>
        </div>
        <div>
          <h2 class="footer-title" data-i18n="nav.businesses">${t('nav.businesses')}</h2>
          <ul>
            <li><a href="raise.html" data-i18n="nav.raise">${t('nav.raise')}</a></li>
            <li><a href="listing-new.html" data-i18n="nav.myListing">${t('nav.myListing')}</a></li>
            <li><a href="index.html#how" data-i18n="nav.how">${t('nav.how')}</a></li>
          </ul>
        </div>
      </div>
      <p class="footer-note" data-i18n="footer.note">${t('footer.note')}</p>
    </div>`;
  document.body.append(footer);
}

// Account area: "Log in" + "Get started", or the user's name + "Log out"
function renderAccount() {
  const box = document.getElementById('account');
  box.replaceChildren();
  const user = getUser();

  if (user) {
    // The name opens the profile page. textContent, never innerHTML for user text.
    const name = el('a', 'account-name', user.first_name);
    name.href = 'profile.html';
    name.title = t('profile.title');
    const logout = el('button', 'btn btn-outline', t('header.logout'));
    logout.type = 'button';
    logout.addEventListener('click', () => {
      clearSession();
      location.href = 'index.html';
    });
    box.append(name, logout);
  } else {
    const login = el('a', 'btn btn-outline', t('header.login'));
    login.href = `login.html?next=${encodeURIComponent(currentPage() + location.search)}`;
    const start = el('a', 'btn btn-primary', t('header.getStarted'));
    start.href = 'register.html';
    box.append(login, start);
  }
}


// =====================================================================
// 4. Company cards
// =====================================================================

// =====================================================================
// Company cards (marketplace, watchlist, home page, company page)
// A "company" here is a row of the company_cards view: the company plus
// its latest public round (goal, raised, investor_count, progress_pct, …).
// =====================================================================

const INDUSTRIES = ['food', 'tech', 'health', 'education', 'energy', 'agriculture',
  'retail', 'tourism', 'logistics', 'construction'];


// Percentage of the funding goal that has been raised (0–100), calculated by the database
function progressOf(company) {
  return Math.min(100, Math.round(company.progress_pct));
}

// Equity the company offers in this round, in percent
function equityOffered(company) {
  return (company.funding_goal / company.valuation) * 100;
}

// The city name in the chosen language
function cityName(company) {
  return getLanguage() === 'ru' && company.city_ru ? company.city_ru : company.city;
}

// Whole days until the round closes (0 on the last day, negative after it)
function daysLeft(company) {
  const msPerDay = 24 * 60 * 60 * 1000;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((new Date(`${company.closes_at}T00:00:00`) - today) / msPerDay);
}

// "18 days left" for open rounds, otherwise the status ("Funded")
function createDeadline(company) {
  if (!company.closes_at) return createStatus(company.status);
  const days = daysLeft(company);
  if (company.status !== 'raising' || days < 0) return createStatus(company.status === 'raising' ? 'closed' : company.status);
  const text = days === 0 ? t('card.lastDay') : t('card.daysLeft').replace('{n}', days);
  return el('span', 'days', text);
}

// The green funding bar: its width (--pct) is the % raised, set in CSS
function createShareBar(company) {
  const bar = el('div', 'share-bar');
  bar.style.setProperty('--pct', `${progressOf(company)}%`);
  if (company.status === 'closed') bar.classList.add('is-closed');
  bar.setAttribute('role', 'img');
  bar.setAttribute('aria-label', `${progressOf(company)}% ${t('card.funded')}`);
  return bar;
}

function createStatus(status) {
  return el('span', `status status-${status}`, t(`status.${status}`));
}


// One fact in the small table at the bottom of the card
function createFact(label, value) {
  const wrap = document.createElement('div');
  wrap.append(el('dt', '', label), el('dd', '', value));
  return wrap;
}


// On phones a wide table becomes one card per row (CSS .table-stack).
// Each cell gets its column name, shown before the value.
function stackOnPhones(table) {
  const names = [...table.querySelectorAll('thead th')].map((th) => th.textContent);
  table.classList.add('table-stack');
  table.querySelectorAll('tbody tr').forEach((row) => {
    [...row.children].forEach((cell, i) => cell.setAttribute('data-label', names[i] || ''));
  });
}

// A photo for the company. Every industry has two (images/photos/food-1.webp,
// food-2.webp …); the company id picks one, so neighbouring cards differ.
// size '-sm' is the 800px version for cards, '' the 1600px one for covers.
function companyPhoto(company, size = '') {
  const number = (company.id % 2) + 1;
  return `images/photos/${company.industry}-${number}${size}.webp`;
}

function createCardPhoto(company) {
  const figure = el('div', 'card-photo');
  const img = document.createElement('img');
  img.src = companyPhoto(company, '-sm');
  img.alt = '';                 // decorative: the name and industry are written below
  img.width = 800;
  img.height = 533;
  img.loading = 'lazy';
  img.decoding = 'async';
  const pill = el('span', 'photo-pill');
  pill.append(createDeadline(company));
  figure.append(img, pill);
  return figure;
}

// One card: photo, then name, tagline, funding bar and numbers.
// The ♡ button (createSaveButton, below) sits on the photo.
function renderCompanyCard(company, onWatchChange) {
  const card = el('article', 'company-card');

  // Name with link, industry and city
  const top = el('div', 'card-top');
  const titleBox = document.createElement('div');
  const title = el('h2', 'card-title');
  const link = el('a', '', company.name);
  link.href = `company.html?id=${company.id}`;
  title.append(link);
  titleBox.append(title, el('p', 'card-meta', `${t(`industry.${company.industry}`)} · ${cityName(company)}`));
  top.append(titleBox);

  // Money raised and progress
  const money = el('div', 'card-money');
  const raised = el('span');
  raised.append(el('strong', '', moneyShort(company.raised)), ` ${t('card.of')} ${moneyShort(company.funding_goal)}`);
  money.append(raised, el('span', '', `${progressOf(company)}%`));

  const facts = el('dl', 'card-facts');
  facts.append(
    createFact(t('card.valuation'), moneyShort(company.valuation)),
    createFact(t('card.equity'), percent(equityOffered(company), 2)),
    createFact(t('card.min'), moneyShort(company.min_investment)),
  );

  // Bottom line: number of investors (days left are on the photo)
  const foot = el('div', 'card-foot');
  foot.append(el('span', '', t('card.investors').replace('{n}', company.investor_count)));

  const body = el('div', 'card-body');
  body.append(top, el('p', 'card-tagline', company.tagline), createShareBar(company), money, facts, foot);
  card.append(createCardPhoto(company), createSaveButton(company, onWatchChange), body);
  return card;
}

// Loads companies from the server. The database does the filtering,
// sorting and paging; params e.g. { status: 'raising', sort: 'progress_desc', limit: 3 }.
// Returns { companies, total }.
async function loadCompanies(params = {}) {
  const query = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v !== undefined && v !== null));
  return api(`/api/companies?${query}`);
}

// Lookup lists (industries, cities, …) from the database, loaded once per page
let lookupsPromise = null;
function loadLookups() {
  if (!lookupsPromise) lookupsPromise = api('/api/lookups');
  return lookupsPromise;
}

// Fills a <select> with the cities (keeps the current choice)
async function fillCitySelect(select, placeholderKey = 'listing.choose') {
  const { cities } = await loadLookups();
  const current = select.value;
  const placeholder = el('option', '', t(placeholderKey));
  placeholder.value = '';
  select.replaceChildren(placeholder, ...cities.map((city) => {
    const option = el('option', '', getLanguage() === 'ru' ? city.name_ru : city.name_en);
    option.value = city.id;
    return option;
  }));
  select.value = current;
}


// =====================================================================
// 5. Pages
// =====================================================================


// =====================================================================
// Marketplace page (R3 + Sort) — all companies with search, industry filter,
// status filter and sorting.
//
// The database does the work: every change sends the filters to
// GET /api/companies, which runs one query with WHERE, ORDER BY and
// LIMIT/OFFSET on the company_cards view. "Show more" asks for the next
// page (OFFSET grows by PAGE_SIZE).
// =====================================================================

const PAGE_SIZE = 24;

function initMarketplace() {
  let activeIndustry = 'all';     // the industry chip that is pressed
  let shown = [];                 // companies currently on the page
  let total = 0;                  // how many match the filters in the database
  let requestNo = 0;              // ignore answers to older requests
  let searchTimer = null;

  const cardsBox = document.getElementById('cards');
  const searchInput = document.getElementById('search');
  const statusSelect = document.getElementById('status-filter');
  const sortSelect = document.getElementById('sort');
  const countText = document.getElementById('result-count');
  const noticeBox = document.getElementById('market-notice');
  const chipsBox = document.getElementById('industry-chips');
  const moreButton = document.getElementById('load-more');

  // Industry filter buttons
  function renderChips() {
    chipsBox.replaceChildren();
    for (const industry of ['all', ...INDUSTRIES]) {
      const chip = el('button', 'chip', t(industry === 'all' ? 'market.allIndustries' : `industry.${industry}`));
      chip.type = 'button';
      chip.dataset.industry = industry;
      chip.setAttribute('aria-pressed', String(industry === activeIndustry));
      chipsBox.append(chip);
    }
  }

  // The filters as query parameters for the server
  function filters(offset) {
    return {
      q: searchInput.value.trim(),
      industry: activeIndustry === 'all' ? '' : activeIndustry,
      status: statusSelect.value === 'all' ? '' : statusSelect.value,
      sort: sortSelect.value,
      limit: PAGE_SIZE,
      offset,
    };
  }

  function renderCards() {
    cardsBox.replaceChildren();
    countText.textContent = t('market.count').replace('{n}', total.toLocaleString(locale()));

    if (shown.length === 0) {
      const empty = el('div', 'empty');
      empty.append(el('p', '', t('market.empty')));
      const reset = el('button', 'btn btn-outline', t('market.reset'));
      reset.type = 'button';
      reset.addEventListener('click', resetFilters);
      empty.append(reset);
      cardsBox.append(empty);
    } else {
      cardsBox.append(...shown.map((company) => renderCompanyCard(company)));
    }
    moreButton.classList.toggle('hidden', shown.length >= total);
  }

  // First page (after any filter change) or the next page ("Show more")
  async function load(append = false) {
    const myRequest = ++requestNo;
    showNotice(noticeBox, '');
    moreButton.disabled = true;
    try {
      const data = await loadCompanies(filters(append ? shown.length : 0));
      if (myRequest !== requestNo) return;   // a newer request already started
      shown = append ? [...shown, ...data.companies] : data.companies;
      total = data.total;
      renderCards();
    } catch (err) {
      cardsBox.replaceChildren();
      showNotice(noticeBox, err.message || t('market.loadError'), 'error');
    } finally {
      moreButton.disabled = false;
    }
  }

  function resetFilters() {
    searchInput.value = '';
    statusSelect.value = 'raising';   // the page is about businesses raising money now
    sortSelect.value = 'recommended';
    activeIndustry = 'all';
    renderChips();
    load();
  }

  chipsBox.addEventListener('click', (event) => {
    const chip = event.target.closest('.chip');
    if (!chip) return;
    activeIndustry = chip.dataset.industry;
    chipsBox.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', String(c === chip)));
    load();
  });
  // Wait until typing pauses, so we do not query the database on every key
  searchInput.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => load(), 300);
  });
  statusSelect.addEventListener('change', () => load());
  sortSelect.addEventListener('change', () => load());
  moreButton.addEventListener('click', () => load(true));
  document.addEventListener('languagechange', () => {
    renderChips();
    if (shown.length > 0) renderCards();
  });

  // The search on the home page sends ?q=…&industry=… here
  searchInput.value = getParam('q') || '';
  if (INDUSTRIES.includes(getParam('industry'))) activeIndustry = getParam('industry');

  renderChips();
  load();
}


// =====================================================================
// Company page — one company: details, funding progress, calculator
// =====================================================================

function initCompanyPage() {
  let company = null;
  let rounds = [];     // all public rounds of the company (funding history)
  const byId = (id) => document.getElementById(id);

  async function loadCompany(id) {
    try {
      const data = await api(`/api/companies/${id}`);
      rounds = data.rounds;
      return data.company;
    } catch (err) {
      if (err.status === 404) return null;
      throw err;
    }
  }

  function refreshWatchButton() {
    byId('watch-btn').textContent = t(isWatched(company.id) ? 'company.unsave' : 'company.save');
  }

  function fillPage() {
    document.title = `${company.name} — ORTAQ`;

    byId('c-cover').src = companyPhoto(company);

    byId('c-name').textContent = company.name;
    byId('c-meta').textContent = `${t(`industry.${company.industry}`)} · ${cityName(company)}`;
    byId('c-tagline').textContent = company.tagline;
    byId('c-description').textContent = company.description;
    byId('c-funds').textContent = company.use_of_funds;

    byId('c-goal-full').textContent = moneyFull(company.funding_goal);
    byId('c-closes').textContent = formatDate(company.closes_at);
    byId('c-valuation').textContent = moneyFull(company.valuation);
    byId('c-equity').textContent = percent(equityOffered(company));
    byId('c-min').textContent = moneyFull(company.min_investment);
    byId('c-stage').textContent = t(`stage.${company.stage}`);
    byId('c-founded').textContent = company.founded_year || '—';
    byId('c-round').textContent = t('company.roundNumber').replace('{n}', company.round_number);
    byId('c-employees').textContent = company.employees || '—';

    byId('c-status').replaceChildren(createStatus(company.status));
    byId('c-days').replaceChildren(company.status === 'raising' ? createDeadline(company) : '');
    byId('c-raised').textContent = moneyFull(company.raised);
    byId('c-goal').textContent = t('company.goal').replace('{goal}', moneyFull(company.funding_goal));
    byId('c-bar').replaceChildren(createShareBar(company));
    byId('c-progress').textContent = t('company.progress')
      .replace('{pct}', progressOf(company))
      .replace('{n}', company.investor_count);

    const investBtn = byId('invest-btn');
    // Businesses cannot invest or save companies
    byId('watch-btn').classList.toggle('hidden', getRole() === 'business');
    if (company.status === 'raising' && daysLeft(company) >= 0 && getRole() !== 'business') {
      investBtn.href = `invest.html?id=${company.id}`;
      investBtn.classList.remove('hidden');
    } else {
      investBtn.classList.add('hidden');
    }
    refreshWatchButton();
    renderRounds();
  }

  // Funding history: every public round of this company
  function renderRounds() {
    const head = document.createElement('tr');
    for (const [key, cls] of [['company.round', ''], ['company.stage', ''], ['company.goalLabel', 'num'], ['dash.raised', 'num'], ['market.status', ''], ['company.closes', '']]) {
      const th = el('th', cls, t(key));
      th.scope = 'col';
      head.append(th);
    }
    const body = document.createElement('tbody');
    for (const r of rounds) {
      const row = document.createElement('tr');
      const status = document.createElement('td');
      status.append(createStatus(r.status));
      row.append(
        el('td', '', t('company.roundNumber').replace('{n}', r.round_number)),
        el('td', '', t(`stage.${r.stage}`)),
        el('td', 'num', moneyShort(r.funding_goal)),
        el('td', 'num', `${moneyShort(r.raised)} · ${Math.round(r.progress_pct)}%`),
        status,
        el('td', '', formatDate(r.closes_at)),
      );
      body.append(row);
    }
    const thead = document.createElement('thead');
    thead.append(head);
    const table = document.createElement('table');
    table.append(thead, body);
    byId('c-rounds').replaceChildren(table);
  }

  async function load() {
    const id = getParam('id');
    try {
      company = id ? await loadCompany(id) : null;
    } catch (error) {
      // The server did not answer: say so instead of "Loading…" forever
      byId('loading').classList.add('hidden');
      showNotice(byId('page-notice'), error.message, 'error');
      return;
    }
    byId('loading').classList.add('hidden');

    if (!company) {
      showNotice(byId('page-notice'), t('company.notFound'), 'error');
      return;
    }

    fillPage();
    byId('company').classList.remove('hidden');

    byId('watch-btn').addEventListener('click', async () => {
      if (!canWatch()) return;   // guests are sent to log in
      try {
        await toggleWatch(company.id);
        refreshWatchButton();
      } catch (error) {
        showNotice(byId('page-notice'), error.message, 'error');
      }
    });
    document.addEventListener('watchlistchange', refreshWatchButton);
    showSimilar();

    // A finished round takes no more money: no calculator, just what happened
    if (company.status !== 'raising') {
      const panel = byId('calc-amount').closest('.panel');
      panel.replaceChildren(el('h3', '', t('calc.title')), el('p', 'muted', t('calc.ended').replace('{company}', company.name)));
      return;
    }
    const amountInput = byId('calc-amount');
    amountInput.value = company.min_investment;
    amountInput.min = company.min_investment;
    setupCalculator({
      input: amountInput,
      share: byId('calc-share'),
      text: byId('calc-text'),
      error: byId('calc-error'),
    }, company);
  }

  // Three other raising companies in the same industry, closest to their goal first
  async function showSimilar() {
    try {
      const { companies } = await loadCompanies({ industry: company.industry, status: 'raising', sort: 'progress_desc', limit: 4 });
      const others = companies.filter((c) => c.id !== company.id).slice(0, 3);
      byId('similar').replaceChildren(...others.map((c) => renderCompanyCard(c)));
    } catch (error) {
      showNotice(byId('similar'), error.message, 'error');
    }
  }

  document.addEventListener('languagechange', () => {
    if (company) {
      fillPage();
      showSimilar();
    }
  });

  load();
}


// =====================================================================
// Portfolio page — the investor's investments and certificates
// =====================================================================

// A paid investment in a round that ended without reaching its goal:
// the escrow money went back to the investor and no shares were issued
function isReturned(inv) {
  return inv.status === 'paid' && inv.round_status === 'closed';
}

function initPortfolioPage() {
  let investments = null;
  const box = document.getElementById('portfolio');
  const notice = document.getElementById('portfolio-notice');

  // One row of the table
  function investmentRow(inv) {
    const row = document.createElement('tr');

    const companyCell = document.createElement('td');
    const link = el('a', '', inv.company_name);
    link.href = `company.html?id=${inv.company_id}`;
    companyCell.append(link);

    const statusCell = document.createElement('td');
    const status = isReturned(inv) ? 'returned' : inv.status;
    const statusClass = { paid: 'raising', pending: 'under_review', failed: 'closed', returned: 'closed' }[status];
    statusCell.append(el('span', `status status-${statusClass}`, t(`investment.${status}`)));

    const actionCell = document.createElement('td');
    if (status === 'returned') {
      actionCell.append(el('span', 'muted', t('portfolio.noShares')));
    } else if (inv.status === 'paid') {
      const download = el('button', 'link-btn', t('portfolio.download'));
      download.type = 'button';
      download.addEventListener('click', () => {
        downloadFile(`/api/investments/${inv.id}/certificate`, `ORTAQ-certificate-${inv.certificate_no}.pdf`)
          .catch((err) => showNotice(notice, err.message, 'error'));
      });
      actionCell.append(download);
    } else if (inv.status === 'pending') {
      const pay = el('a', '', t('portfolio.completePayment'));
      pay.href = `payment.html?ref=${encodeURIComponent(inv.pending_reference)}`;
      actionCell.append(pay);
    } else if (inv.round_status === 'raising') {
      // The payment failed, but the round is still open: start a new attempt
      const retry = el('button', 'link-btn', t('portfolio.tryAgain'));
      retry.type = 'button';
      retry.addEventListener('click', async () => {
        try {
          const data = await api(`/api/investments/${inv.id}/retry`, { method: 'POST', body: {} });
          location.href = `payment.html?ref=${encodeURIComponent(data.reference)}`;
        } catch (err) {
          showNotice(notice, err.message, 'error');
        }
      });
      actionCell.append(retry);
    } else {
      actionCell.append(el('span', 'muted', '—'));
    }

    // How to reach the company (its owner's phone and email)
    const contactCell = document.createElement('td');
    contactCell.append(el('div', '', inv.company_phone || '—'), el('div', 'muted small', inv.company_email || ''));

    row.append(
      companyCell,
      el('td', 'num', moneyFull(inv.amount)),
      el('td', 'num', percent(inv.equity_pct, 4)),
      statusCell,
      el('td', '', formatDate(inv.paid_at || inv.created_at)),
      actionCell,
      contactCell,
    );
    return row;
  }

  function renderPortfolio() {
    box.replaceChildren();

    if (investments.length === 0) {
      const empty = el('div', 'empty');
      empty.append(el('p', '', t('portfolio.empty')));
      const link = el('a', 'btn btn-primary', t('entry.investCta'));
      link.href = 'marketplace.html';
      empty.append(link);
      box.append(empty);
      return;
    }

    // Money in a round that missed its goal went back to the investor: not counted
    const paid = investments.filter((inv) => inv.status === 'paid' && !isReturned(inv));
    const total = paid.reduce((sum, inv) => sum + inv.amount, 0);
    const companies = new Set(paid.map((inv) => inv.company_id)).size;

    const summary = el('div', 'summary-row');
    summary.append(
      summaryCard(moneyFull(total), t('portfolio.total')),
      summaryCard(String(companies), t('portfolio.companies')),
      summaryCard(String(paid.length), t('portfolio.certificates')),
    );

    const headRow = document.createElement('tr');
    const columns = [
      ['portfolio.colCompany', ''], ['portfolio.colAmount', 'num'], ['portfolio.colShare', 'num'],
      ['portfolio.colStatus', ''], ['portfolio.colDate', ''], ['portfolio.colCertificate', ''], ['portfolio.colContact', ''],
    ];
    for (const [key, cls] of columns) {
      const th = el('th', cls, t(key));
      th.scope = 'col';
      headRow.append(th);
    }
    const head = document.createElement('thead');
    head.append(headRow);

    const body = document.createElement('tbody');
    investments.forEach((inv) => body.append(investmentRow(inv)));
    const table = document.createElement('table');
    table.append(head, body);
    stackOnPhones(table);

    const wrap = el('div', 'table-wrap');
    wrap.append(table);

    // Chart: how the money is spread across industries
    const totals = {};
    paid.forEach((inv) => { totals[inv.industry] = (totals[inv.industry] || 0) + inv.amount; });
    const chartPanel = el('section', 'panel chart-panel');
    const chart = el('div', 'bar-chart');
    chartPanel.append(el('h2', '', t('portfolio.chartTitle')), chart);
    renderBarChart(chart, Object.entries(totals)
      .sort((a, b) => b[1] - a[1])
      .map(([industry, amount]) => ({ label: t(`industry.${industry}`), value: amount, text: moneyShort(amount) })));

    box.append(summary, chartPanel, wrap);
  }

  async function load() {
    if (!requireUser('investor')) return;
    try {
      investments = (await api('/api/investments')).investments;
      renderPortfolio();
    } catch (err) {
      box.replaceChildren();
      showNotice(notice, err.message, 'error');
    }
  }

  document.addEventListener('languagechange', () => {
    if (investments) renderPortfolio();
  });

  load();
}


// =====================================================================
// Raise page — "Plan your round" calculator and funded companies
// =====================================================================

function initRaisePage() {
  // Bank loan or ORTAQ: on phones each row becomes a card with both answers labelled
  const compare = document.querySelector('.compare');
  stackOnPhones(compare);
  document.addEventListener('languagechange', () => stackOnPhones(compare));

  const goalInput = document.getElementById('plan-goal');
  const valuationInput = document.getElementById('plan-valuation');
  const FEE = 0.05;   // 5% of the money raised, only if the round succeeds

  function updatePlan() {
    const goal = Number(goalInput.value);
    const valuation = Number(valuationInput.value);
    const share = goal > 0 && valuation > 0 ? (goal / valuation) * 100 : 0;
    let error = '';
    if (goal < 1000000) error = t('listing.errorGoal');
    else if (share < 1 || share > 49) error = t('listing.errorEquity');

    document.getElementById('plan-share').textContent = percent(share, 2);
    document.getElementById('plan-keep').textContent = percent(100 - share, 2);
    document.getElementById('plan-fee').textContent = moneyFull(goal * FEE);
    document.getElementById('plan-receive').textContent = moneyFull(goal * (1 - FEE));
    document.getElementById('plan-bar').style.width = `${Math.min(share, 100)}%`;
    document.getElementById('plan-error').textContent = error;
  }

  async function showFunded() {
    const box = document.getElementById('funded');
    try {
      const { companies: funded } = await loadCompanies({ status: 'funded', sort: 'raised_desc', limit: 3 });
      box.replaceChildren(...funded.map((c) => renderCompanyCard(c)));
    } catch (error) {
      showNotice(box, error.message, 'error');
    }
  }

  goalInput.addEventListener('input', updatePlan);
  valuationInput.addEventListener('input', updatePlan);
  document.addEventListener('languagechange', () => {
    updatePlan();
    showFunded();
  });
  updatePlan();
  showFunded();
}
