// =====================================================================
// anushervon.js — owner: Anushervon
//
// Graded features:
//   R3   · Company cards built from data (fetch + async/await), search,
//          industry filter, "nothing found" message      → marketplace.html
//   Sort · Sort the cards by raised, valuation, name (both ways)
//   Bonus· Data loaded with fetch + "Loading…" + error message
//
// Also the core that every page needs:
//   1. Talking to the server (api) and remembering who is logged in
//   2. Small helpers (money format, el, showNotice, …)
//   3. Header, footer, account area, language switch
//   4. Company cards
//   5. Pages: marketplace, company, invest, payment, portfolio
//   6. Start: runs when the page has loaded
//
// Script order on every page (all with defer):
//   translations.js → data/companies.js → anushervon.js → darkhan.js →
//   sabina.js → assem.js
// Each file only DEFINES functions at the top level and starts its
// pages inside "DOMContentLoaded", so every function from every file
// already exists when the pages start.
// =====================================================================


// =====================================================================
// 1. Server and login session
// =====================================================================

// Where the server lives:
// - opened from our own server (localhost:3000)  → same address, so ""
// - opened from GitHub Pages                     → the Render server
// - opened any other way (Live Server, double-click) → the local server
const RENDER_URL = 'https://ules-api.onrender.com';
const API_BASE = location.port === '3000'
  ? ''
  : location.hostname.endsWith('github.io') ? RENDER_URL : 'http://localhost:3000';

const TOKEN_KEY = 'ules-token';
const USER_KEY = 'ules-user';
const SIDE_KEY = 'ules-side';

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

// Send a request to the server and return the JSON answer.
// Example: const data = await api('/api/companies');
async function api(path, options = {}) {
  const headers = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(API_BASE + path, {
      method: options.method || 'GET',
      headers,
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    // fetch only throws when the server cannot be reached at all
    throw new ApiError(t('error.network'), 0);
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
// 2. Helpers used by everyone's pages
// =====================================================================

const ICONS = {
  heart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/></svg>',
  moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z"/></svg>',
  sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
  close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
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
// 3. Header, footer, account, language
// =====================================================================

// Is the visitor on the investor side or the business side?
// A page can fix its side with <body data-side="business">.
function getSide() {
  const pageSide = document.body.dataset.side;
  if (pageSide === 'investor' || pageSide === 'business') {
    localStorage.setItem(SIDE_KEY, pageSide);
    return pageSide;
  }
  return localStorage.getItem(SIDE_KEY) || 'investor';
}

const NAV = {
  investor: [
    { href: 'marketplace.html', key: 'nav.marketplace' },
    { href: 'watchlist.html', key: 'nav.watchlist' },
    { href: 'portfolio.html', key: 'nav.portfolio' },
    { href: 'about.html', key: 'nav.how' },
  ],
  business: [
    { href: 'business.html', key: 'nav.forBusiness' },
    { href: 'listing-new.html', key: 'nav.createListing' },
    { href: 'dashboard.html', key: 'nav.dashboard' },
    { href: 'about.html', key: 'nav.how' },
  ],
};

// The header and footer are the same on every page, so they are built here
// instead of being copied into 13 HTML files. The templates contain only
// our own fixed text; the user's name is added later with textContent.
function sideSwitchHTML(side) {
  return `
    <nav class="side-switch" aria-label="${t('nav.sideLabel')}">
      <a href="marketplace.html" aria-current="${side === 'investor'}" data-i18n="nav.investors">${t('nav.investors')}</a>
      <a href="business.html" aria-current="${side === 'business'}" data-i18n="nav.businesses">${t('nav.businesses')}</a>
    </nav>`;
}

function renderHeader() {
  const side = getSide();
  const page = currentPage();
  const links = NAV[side].map((item) => `
      <li><a href="${item.href}" data-i18n="${item.key}"${item.href === page ? ' aria-current="page"' : ''}>${t(item.key)}</a></li>`).join('');

  const header = document.createElement('header');
  header.className = 'site-header';
  header.innerHTML = `
    <div class="container header-inner">
      <a class="brand" href="index.html" aria-label="Üles — ${t('nav.home')}"><span class="brand-u">U</span>les</a>
      <div class="header-side-switch">${sideSwitchHTML(side)}</div>
      <nav class="main-nav" id="main-nav" aria-label="${t('nav.mainLabel')}">
        <ul>${links}</ul>
        ${sideSwitchHTML(side)}
      </nav>
      <div class="header-tools">
        <a class="icon-btn" href="watchlist.html" id="watch-link" aria-label="${t('nav.watchlist')}">
          ${ICONS.heart}<span class="watch-count hidden" id="watch-count">0</span>
        </a>
        <button class="icon-btn" type="button" id="lang-toggle" aria-label="${t('header.language')}">${t('header.langButton')}</button>
        <button class="icon-btn" type="button" id="theme-toggle" aria-label="${t('header.theme')}"></button>
        <div class="account" id="account"></div>
        <button class="icon-btn burger" type="button" id="burger" aria-controls="main-nav" aria-expanded="false" aria-label="${t('header.menu')}">${ICONS.menu}</button>
      </div>
    </div>`;
  document.body.prepend(header);
  if (side === 'business') document.getElementById('watch-link').classList.add('hidden');
}

function renderFooter() {
  const footer = document.createElement('footer');
  footer.className = 'site-footer';
  footer.innerHTML = `
    <div class="container">
      <div class="footer-inner">
        <div class="footer-about">
          <a class="brand" href="index.html"><span class="brand-u">U</span>les</a>
          <p data-i18n="footer.about">${t('footer.about')}</p>
        </div>
        <div>
          <h3 data-i18n="nav.investors">${t('nav.investors')}</h3>
          <ul>
            <li><a href="marketplace.html" data-i18n="nav.marketplace">${t('nav.marketplace')}</a></li>
            <li><a href="watchlist.html" data-i18n="nav.watchlist">${t('nav.watchlist')}</a></li>
            <li><a href="portfolio.html" data-i18n="nav.portfolio">${t('nav.portfolio')}</a></li>
          </ul>
        </div>
        <div>
          <h3 data-i18n="nav.businesses">${t('nav.businesses')}</h3>
          <ul>
            <li><a href="business.html" data-i18n="nav.forBusiness">${t('nav.forBusiness')}</a></li>
            <li><a href="listing-new.html" data-i18n="nav.createListing">${t('nav.createListing')}</a></li>
            <li><a href="about.html" data-i18n="nav.how">${t('nav.how')}</a></li>
          </ul>
        </div>
      </div>
      <p class="footer-note" data-i18n="footer.note">${t('footer.note')}</p>
    </div>`;
  document.body.append(footer);
}

// Account area in the header: "Log in" or the user's name + "Log out"
function renderAccount() {
  const box = document.getElementById('account');
  box.replaceChildren();
  const user = getUser();

  if (user) {
    const name = el('span', 'account-name', user.full_name.split(' ')[0]);   // textContent, never innerHTML for user text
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
    box.append(login);
  }
}

// Language switch (EN / RU). Pages that build content with JavaScript
// listen for the "languagechange" event and draw it again.
function setupLanguage() {
  const button = document.getElementById('lang-toggle');
  button.addEventListener('click', () => {
    setLanguage(getLanguage() === 'en' ? 'ru' : 'en');
    button.textContent = t('header.langButton');
    renderAccount();
    document.dispatchEvent(new Event('languagechange'));
  });
}


// =====================================================================
// 4. Company cards (used by the marketplace, watchlist and dashboard)
// =====================================================================

const INDUSTRIES = ['food', 'tech', 'health', 'education', 'energy', 'agriculture',
  'retail', 'tourism', 'logistics', 'construction'];

// Percentage of the funding goal that has been raised (0–100)
function progressOf(company) {
  return Math.min(100, Math.round((company.raised / company.funding_goal) * 100));
}

// Equity the company offers in this round, in percent
function equityOffered(company) {
  return (company.funding_goal / company.valuation) * 100;
}

// The funding bar made of 20 "shares"
function createShareBar(company) {
  const bar = el('div', 'share-bar');
  bar.style.setProperty('--pct', `${progressOf(company)}%`);
  if (company.status === 'funded') bar.classList.add('is-funded');
  bar.setAttribute('role', 'img');
  bar.setAttribute('aria-label', `${progressOf(company)}% ${t('card.funded')}`);
  return bar;
}

function createStatus(status) {
  return el('span', `status status-${status}`, t(`status.${status}`));
}

function createMonogram(company) {
  const mono = el('span', `monogram cover-${company.cover}`, company.name.charAt(0));
  mono.setAttribute('aria-hidden', 'true');
  return mono;
}

// One fact in the small table at the bottom of the card
function createFact(label, value) {
  const wrap = document.createElement('div');
  wrap.append(el('dt', '', label), el('dd', '', value));
  return wrap;
}

// One card. The heart button comes from assem.js (createSaveButton).
function renderCompanyCard(company, onWatchChange) {
  const card = el('article', 'company-card');

  // Top: monogram, name with link, industry and city
  const top = el('div', 'card-top');
  const titleBox = document.createElement('div');
  const title = el('h2', 'card-title');
  const link = el('a', '', company.name);
  link.href = `company.html?id=${company.id}`;
  title.append(link);
  titleBox.append(title, el('p', 'card-meta', `${t(`industry.${company.industry}`)}, ${company.city}`));
  top.append(createMonogram(company), titleBox);

  // Money raised and progress
  const money = el('div', 'card-money');
  const raised = el('span');
  raised.append(el('strong', '', moneyShort(company.raised)), ` ${t('card.of')} ${moneyShort(company.funding_goal)}`);
  money.append(raised, el('span', '', `${progressOf(company)}%`));

  const facts = el('dl', 'card-facts');
  facts.append(
    createFact(t('card.valuation'), moneyShort(company.valuation)),
    createFact(t('card.equity'), percent(equityOffered(company))),
    createFact(t('card.min'), moneyShort(company.min_investment)),
  );

  card.append(
    top,
    createSaveButton(company, onWatchChange),
    el('p', 'card-tagline', company.tagline),
    money,
    createShareBar(company),
    facts,
    createStatus(company.status),
  );
  return card;
}

// Bonus · Loads every listed company from the server with fetch.
// If the server cannot be reached, uses the demo list from
// data/companies.js instead. Returns { companies, offline }.
async function loadCompanies() {
  try {
    const data = await api('/api/companies');
    return { companies: data.companies, offline: false };
  } catch {
    return { companies: SAMPLE_COMPANIES, offline: true };
  }
}


// =====================================================================
// 5a. Marketplace — R3 (cards, search, filter, empty message) + Sort
// =====================================================================

function initMarketplace() {
  let allCompanies = [];          // everything loaded from the server
  let activeIndustry = 'all';     // the industry chip that is pressed

  const cardsBox = document.getElementById('cards');
  const searchInput = document.getElementById('search');
  const statusSelect = document.getElementById('status-filter');
  const sortSelect = document.getElementById('sort');
  const countText = document.getElementById('result-count');
  const noticeBox = document.getElementById('market-notice');
  const chipsBox = document.getElementById('industry-chips');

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

  // R3: which companies match the search and filters
  function getVisibleCompanies() {
    const query = searchInput.value.trim().toLowerCase();

    const matching = allCompanies.filter((company) => {
      const text = `${company.name} ${company.tagline} ${company.city} ${t(`industry.${company.industry}`)}`.toLowerCase();
      const matchesSearch = query === '' || text.includes(query);
      const matchesIndustry = activeIndustry === 'all' || company.industry === activeIndustry;
      const matchesStatus = statusSelect.value === 'all' || company.status === statusSelect.value;
      return matchesSearch && matchesIndustry && matchesStatus;
    });

    return sortCompanies(matching, sortSelect.value);
  }

  // Sort: returns a sorted copy of the list
  function sortCompanies(list, sortBy) {
    const sorted = [...list];   // copy, so the original order is kept
    const byNumber = (getValue, direction) => (a, b) => (getValue(a) - getValue(b)) * direction;

    if (sortBy === 'raised_desc') sorted.sort(byNumber((c) => c.raised, -1));
    if (sortBy === 'raised_asc') sorted.sort(byNumber((c) => c.raised, 1));
    if (sortBy === 'valuation_asc') sorted.sort(byNumber((c) => c.valuation, 1));
    if (sortBy === 'valuation_desc') sorted.sort(byNumber((c) => c.valuation, -1));
    if (sortBy === 'progress_desc') sorted.sort(byNumber((c) => c.raised / c.funding_goal, -1));
    if (sortBy === 'name_asc') sorted.sort((a, b) => a.name.localeCompare(b.name));
    if (sortBy === 'name_desc') sorted.sort((a, b) => b.name.localeCompare(a.name));
    if (sortBy === 'recommended') sorted.sort((a, b) => Number(b.featured) - Number(a.featured));
    return sorted;
  }

  function renderCards() {
    const companies = getVisibleCompanies();
    cardsBox.replaceChildren();
    countText.textContent = t('market.count').replace('{n}', companies.length);

    if (companies.length === 0) {
      const empty = el('div', 'empty');
      empty.append(el('p', '', t('market.empty')));
      const reset = el('button', 'btn btn-outline', t('market.reset'));
      reset.type = 'button';
      reset.addEventListener('click', resetFilters);
      empty.append(reset);
      cardsBox.append(empty);
      return;
    }

    for (const company of companies) {
      cardsBox.append(renderCompanyCard(company));
    }
  }

  function resetFilters() {
    searchInput.value = '';
    statusSelect.value = 'all';
    sortSelect.value = 'recommended';
    activeIndustry = 'all';
    renderChips();
    renderCards();
  }

  async function load() {
    renderChips();
    try {
      const result = await loadCompanies();
      allCompanies = result.companies;
      if (result.offline) showNotice(noticeBox, t('market.offline'), '');
      renderCards();
    } catch {
      cardsBox.replaceChildren();
      showNotice(noticeBox, t('market.loadError'), 'error');
    }
  }

  chipsBox.addEventListener('click', (event) => {
    const chip = event.target.closest('.chip');
    if (!chip) return;
    activeIndustry = chip.dataset.industry;
    chipsBox.querySelectorAll('.chip').forEach((c) => {
      c.setAttribute('aria-pressed', String(c === chip));
    });
    renderCards();
  });
  searchInput.addEventListener('input', renderCards);
  statusSelect.addEventListener('change', renderCards);
  sortSelect.addEventListener('change', renderCards);
  document.addEventListener('languagechange', () => {
    renderChips();
    if (allCompanies.length > 0) renderCards();
  });

  load();
}


// =====================================================================
// 5b. Company page — details, funding, watchlist button, calculator
// =====================================================================

function initCompanyPage() {
  let company = null;
  const byId = (id) => document.getElementById(id);

  // From the server, or from the demo list if the server is off
  async function loadCompany(id) {
    try {
      return (await api(`/api/companies/${id}`)).company;
    } catch (err) {
      if (err.status === 404) return null;
      return SAMPLE_COMPANIES.find((c) => c.id === Number(id)) || null;
    }
  }

  function refreshWatchButton() {
    byId('watch-btn').textContent = t(isWatched(company.id) ? 'company.unsave' : 'company.save');
  }

  function fillPage() {
    document.title = `${company.name} — Üles`;

    const mono = byId('c-monogram');
    mono.className = `monogram cover-${company.cover}`;
    mono.textContent = company.name.charAt(0);

    byId('c-name').textContent = company.name;
    byId('c-meta').textContent = `${t(`industry.${company.industry}`)}, ${company.city}`;
    byId('c-tagline').textContent = company.tagline;
    byId('c-description').textContent = company.description;
    byId('c-funds').textContent = company.use_of_funds;

    byId('c-valuation').textContent = moneyFull(company.valuation);
    byId('c-equity').textContent = percent(equityOffered(company));
    byId('c-min').textContent = moneyFull(company.min_investment);
    byId('c-stage').textContent = t(`stage.${company.stage}`);
    byId('c-founded').textContent = company.founded || '—';
    byId('c-employees').textContent = company.employees || '—';

    byId('c-status').replaceChildren(createStatus(company.status));
    byId('c-raised').textContent = moneyFull(company.raised);
    byId('c-goal').textContent = t('company.goal').replace('{goal}', moneyFull(company.funding_goal));
    byId('c-bar').replaceChildren(createShareBar(company));
    byId('c-progress').textContent = t('company.progress')
      .replace('{pct}', progressOf(company))
      .replace('{n}', company.investors);

    const investBtn = byId('invest-btn');
    if (company.status === 'raising') {
      investBtn.href = `invest.html?id=${company.id}`;
      investBtn.classList.remove('hidden');
    } else {
      investBtn.classList.add('hidden');
    }
    refreshWatchButton();
  }

  async function load() {
    const id = getParam('id');
    company = id ? await loadCompany(id) : null;
    byId('loading').classList.add('hidden');

    if (!company) {
      showNotice(byId('page-notice'), t('company.notFound'), 'error');
      return;
    }

    fillPage();
    byId('company').classList.remove('hidden');

    byId('watch-btn').addEventListener('click', () => {
      toggleWatch(company.id);
      refreshWatchButton();
    });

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

  document.addEventListener('languagechange', () => {
    if (company) fillPage();
  });

  load();
}


// =====================================================================
// 5c. Invest page — choose an amount, then go to the payment page
// =====================================================================

function initInvestPage() {
  let company = null;
  const form = document.getElementById('invest-form');
  const amountInput = document.getElementById('amount');
  const riskBox = document.getElementById('risk');
  const notice = document.getElementById('form-notice');

  function fillText() {
    const left = company.funding_goal - company.raised;
    document.getElementById('invest-title').textContent = t('invest.titleCompany').replace('{company}', company.name);
    document.getElementById('invest-lead').textContent = t('invest.lead')
      .replace('{valuation}', moneyFull(company.valuation));
    document.getElementById('amount-hint').textContent = t('invest.hint')
      .replace('{min}', moneyFull(company.min_investment))
      .replace('{left}', moneyFull(left));
  }

  // Shows a message next to each wrong field. Returns true if all is fine.
  function validateInvestForm() {
    const amount = Number(amountInput.value);
    let amountError = '';
    if (amountInput.value.trim() === '') amountError = t('invest.errorEmpty');
    else if (!Number.isInteger(amount)) amountError = t('invest.errorWhole');
    else amountError = checkAmount(amount, company);

    document.getElementById('amount-error').textContent = amountError;
    amountInput.closest('.field').classList.toggle('is-invalid', amountError !== '');

    const riskError = riskBox.checked ? '' : t('invest.errorRisk');
    document.getElementById('risk-error').textContent = riskError;

    return amountError === '' && riskError === '';
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!validateInvestForm()) return;

    const button = document.getElementById('submit-btn');
    button.disabled = true;
    try {
      const data = await api('/api/investments', {
        method: 'POST',
        body: { company_id: company.id, amount: Number(amountInput.value) },
      });
      location.href = `payment.html?ref=${encodeURIComponent(data.investment.payment_ref)}`;
    } catch (err) {
      showNotice(notice, err.message, 'error');
      button.disabled = false;
    }
  });

  async function load() {
    if (!requireUser('investor')) return;

    const id = Number(getParam('id'));
    try {
      company = (await api(`/api/companies/${id}`)).company;
    } catch (err) {
      showNotice(notice, err.status === 404 ? t('company.notFound') : err.message, 'error');
      return;
    }
    if (company.status !== 'raising') {
      showNotice(notice, t('invest.closed'), 'error');
      return;
    }

    document.getElementById('back-link').href = `company.html?id=${company.id}`;
    fillText();
    amountInput.value = company.min_investment;
    setupCalculator({
      input: amountInput,
      share: document.getElementById('share'),
      text: document.getElementById('share-text'),
      error: document.getElementById('amount-error'),
    }, company);
    form.classList.remove('hidden');
  }

  document.addEventListener('languagechange', () => {
    if (company) fillText();
  });

  load();
}


// =====================================================================
// 5d. Payment page — the demo bank. "Pay" confirms the payment on the
//     server, which marks the investment as paid and issues a certificate.
// =====================================================================

function initPaymentPage() {
  let investment = null;
  const ref = getParam('ref');
  const notice = document.getElementById('pay-notice');
  const payBtn = document.getElementById('pay-btn');
  const cancelBtn = document.getElementById('cancel-btn');

  function fillPayment() {
    document.getElementById('pay-company').textContent = investment.company_name;
    document.getElementById('pay-share').textContent = percent(investment.equity_pct, 4);
    document.getElementById('pay-ref').textContent = investment.payment_ref;
    document.getElementById('pay-amount').textContent = moneyFull(investment.amount);
    payBtn.textContent = t('pay.pay').replace('{amount}', moneyFull(investment.amount));
  }

  function showDone(success, certificateNo, investmentId) {
    document.getElementById('pay-card').classList.add('hidden');
    document.getElementById('pay-done').classList.remove('hidden');
    document.getElementById('done-title').textContent = t(success ? 'pay.successTitle' : 'pay.failTitle');
    document.getElementById('done-text').textContent = success
      ? t('pay.successText').replace('{company}', investment.company_name).replace('{cert}', certificateNo)
      : t('pay.failText');

    const actions = document.getElementById('done-actions');
    actions.replaceChildren();
    if (success) {
      const download = el('button', 'btn btn-primary', t('portfolio.download'));
      download.type = 'button';
      download.addEventListener('click', () => {
        downloadFile(`/api/investments/${investmentId}/certificate`, `Ules-certificate-${certificateNo}.pdf`)
          .catch((err) => showNotice(notice, err.message, 'error'));
      });
      const portfolio = el('a', 'btn btn-outline', t('pay.toPortfolio'));
      portfolio.href = 'portfolio.html';
      actions.append(download, portfolio);
    } else {
      const back = el('a', 'btn btn-outline', t('pay.backToCompany'));
      back.href = `company.html?id=${investment.company_id}`;
      actions.append(back);
    }
  }

  async function confirmPayment(success) {
    payBtn.disabled = true;
    cancelBtn.disabled = true;
    try {
      const result = await api('/api/payments/confirm', { method: 'POST', body: { ref, success } });
      showDone(result.status === 'paid', result.certificate_no, result.investment_id);
    } catch (err) {
      showNotice(notice, err.message, 'error');
      payBtn.disabled = false;
      cancelBtn.disabled = false;
    }
  }

  async function load() {
    if (!requireUser('investor')) return;
    try {
      investment = (await api(`/api/investments/ref/${encodeURIComponent(ref)}`)).investment;
    } catch (err) {
      showNotice(notice, err.message, 'error');
      return;
    }
    if (investment.status !== 'pending') {
      showNotice(notice, t('pay.alreadyDone'), '');
      return;
    }
    fillPayment();
    document.getElementById('pay-card').classList.remove('hidden');
    payBtn.addEventListener('click', () => confirmPayment(true));
    cancelBtn.addEventListener('click', () => confirmPayment(false));
  }

  document.addEventListener('languagechange', () => {
    if (investment) fillPayment();
  });

  load();
}


// =====================================================================
// 5e. Portfolio page — the investor's investments and certificates
// =====================================================================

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
    statusCell.append(el('span', `status status-${inv.status === 'paid' ? 'raising' : 'under_review'}`, t(`investment.${inv.status}`)));

    const actionCell = document.createElement('td');
    if (inv.status === 'paid') {
      const download = el('button', 'link-btn', t('portfolio.download'));
      download.type = 'button';
      download.addEventListener('click', () => {
        downloadFile(`/api/investments/${inv.id}/certificate`, `Ules-certificate-${inv.certificate_no}.pdf`)
          .catch((err) => showNotice(notice, err.message, 'error'));
      });
      actionCell.append(download);
    } else {
      const pay = el('a', '', t('portfolio.completePayment'));
      pay.href = `payment.html?ref=${encodeURIComponent(inv.payment_ref)}`;
      actionCell.append(pay);
    }

    row.append(
      companyCell,
      el('td', 'num', moneyFull(inv.amount)),
      el('td', 'num', percent(inv.equity_pct, 4)),
      statusCell,
      el('td', '', formatDate(inv.paid_at || inv.created_at)),
      actionCell,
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

    const paid = investments.filter((inv) => inv.status === 'paid');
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
      ['portfolio.colStatus', ''], ['portfolio.colDate', ''], ['portfolio.colCertificate', ''],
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

    const wrap = el('div', 'table-wrap');
    wrap.append(table);
    box.append(summary, wrap);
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
// 6. Start — runs once the HTML and all scripts are loaded.
// This listener is added first, so the header exists before the other
// files' listeners (theme, burger, watchlist counter) run.
// =====================================================================

document.addEventListener('DOMContentLoaded', () => {
  renderHeader();
  renderFooter();
  setupLanguage();
  renderAccount();
  translatePage();

  const page = currentPage();
  if (page === 'marketplace.html') initMarketplace();
  if (page === 'company.html') initCompanyPage();
  if (page === 'invest.html') initInvestPage();
  if (page === 'payment.html') initPaymentPage();
  if (page === 'portfolio.html') initPortfolioPage();
});
