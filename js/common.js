// =====================================================================
// common.js — runs on every page
// Header and footer, burger menu (R1), dark/light theme (R2),
// language switch, investor/business side, watchlist counter (E2),
// and small helpers that page scripts use.
// =====================================================================

const SIDE_KEY = 'ules-side';
const THEME_KEY = 'ules-theme';
const WATCH_KEY = 'ules-watchlist';

const ICONS = {
  heart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/></svg>',
  moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z"/></svg>',
  sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
  close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg>',
};

// ---------------------------------------------------------------------
// Side: is the visitor on the investor side or the business side?
// A page can fix its side with <body data-side="business">.
// Pages that belong to both sides use the side the visitor chose last.
// ---------------------------------------------------------------------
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

function currentPage() {
  return location.pathname.split('/').pop() || 'index.html';
}

// ---------------------------------------------------------------------
// Header and footer are the same on every page, so they are built here
// instead of being copied into 13 HTML files. The templates contain only
// our own fixed text; the user's name is added later with textContent.
// ---------------------------------------------------------------------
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
      <a class="brand" href="index.html" aria-label="ORTAQ"><img class="brand-logo" src="images/ortaq-logo.png" alt="ORTAQ"></a>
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
          <a class="brand" href="index.html"><img class="brand-logo" src="images/ortaq-logo.png" alt="ORTAQ"></a>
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

// ---------------------------------------------------------------------
// Account area in the header: "Log in / Sign up" or the user's name
// ---------------------------------------------------------------------
function renderAccount() {
  const box = document.getElementById('account');
  box.replaceChildren();
  const user = getUser();

  if (user) {
    const name = document.createElement('span');
    name.className = 'account-name';
    name.textContent = user.full_name.split(' ')[0];   // textContent: never innerHTML for user text

    const logout = document.createElement('button');
    logout.type = 'button';
    logout.className = 'btn btn-outline';
    logout.textContent = t('header.logout');
    logout.addEventListener('click', () => {
      clearSession();
      location.href = 'index.html';
    });
    box.append(name, logout);
  } else {
    const login = document.createElement('a');
    login.className = 'btn btn-outline';
    login.href = `login.html?next=${encodeURIComponent(currentPage() + location.search)}`;
    login.textContent = t('header.login');
    box.append(login);
  }
}

// ---------------------------------------------------------------------
// R1 · Burger menu: on phones the button opens and closes the menu.
// Clicking a link inside the open menu closes it.
// ---------------------------------------------------------------------
function setupBurger() {
  const burger = document.getElementById('burger');
  const menu = document.getElementById('main-nav');

  function setMenu(open) {
    menu.classList.toggle('open', open);
    burger.setAttribute('aria-expanded', String(open));
    burger.innerHTML = open ? ICONS.close : ICONS.menu;
  }

  burger.addEventListener('click', () => {
    setMenu(!menu.classList.contains('open'));
  });

  menu.addEventListener('click', (event) => {
    if (event.target.closest('a')) setMenu(false);
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') setMenu(false);
  });
}

// ---------------------------------------------------------------------
// R2 · Dark / light theme: toggles the class "dark" on <body> and
// remembers the choice in localStorage, so every page and every reload
// uses it.
// ---------------------------------------------------------------------
function applyTheme(theme) {
  document.body.classList.toggle('dark', theme === 'dark');
  const button = document.getElementById('theme-toggle');
  if (button) button.innerHTML = theme === 'dark' ? ICONS.sun : ICONS.moon;
}

function setupTheme() {
  applyTheme(localStorage.getItem(THEME_KEY) || 'light');

  document.getElementById('theme-toggle').addEventListener('click', () => {
    const next = document.body.classList.contains('dark') ? 'light' : 'dark';
    localStorage.setItem(THEME_KEY, next);   // saved as the string "dark" or "light"
    applyTheme(next);
  });
}

// ---------------------------------------------------------------------
// Language switch (EN / RU). Text on the page is translated by i18n.js;
// pages that build content with JavaScript listen for "languagechange"
// and draw it again.
// ---------------------------------------------------------------------
function setupLanguage() {
  document.getElementById('lang-toggle').addEventListener('click', () => {
    setLanguage(getLanguage() === 'en' ? 'ru' : 'en');
    document.getElementById('lang-toggle').textContent = t('header.langButton');
    renderAccount();
    document.dispatchEvent(new Event('languagechange'));
  });
}

// ---------------------------------------------------------------------
// E2 · Watchlist: companies the visitor saved, stored in localStorage
// as an array of company ids. The header shows how many.
// ---------------------------------------------------------------------
function getWatchlist() {
  const saved = localStorage.getItem(WATCH_KEY);
  return saved ? JSON.parse(saved) : [];
}

function isWatched(id) {
  return getWatchlist().includes(id);
}

// Adds the company if it is not saved yet, removes it if it is. Returns the new state.
function toggleWatch(id) {
  let list = getWatchlist();
  const watched = list.includes(id);
  list = watched ? list.filter((savedId) => savedId !== id) : [...list, id];
  localStorage.setItem(WATCH_KEY, JSON.stringify(list));
  updateWatchCount();
  return !watched;
}

function updateWatchCount() {
  const badge = document.getElementById('watch-count');
  if (!badge) return;
  const count = getWatchlist().length;
  badge.textContent = count;
  badge.classList.toggle('hidden', count === 0);
}

// ---------------------------------------------------------------------
// Helpers used by page scripts
// ---------------------------------------------------------------------

// ₸1.5B / ₸1,5 млрд — short form for cards
function moneyShort(amount) {
  const locale = getLanguage() === 'ru' ? 'ru-RU' : 'en-US';
  const number = new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 }).format(amount);
  return `₸${number}`;
}

// ₸250,000 / ₸250 000 — full form for forms and receipts
function moneyFull(amount) {
  const locale = getLanguage() === 'ru' ? 'ru-RU' : 'en-US';
  return `₸${new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(amount)}`;
}

function percent(value, digits = 1) {
  const locale = getLanguage() === 'ru' ? 'ru-RU' : 'en-US';
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: digits }).format(value)}%`;
}

function formatDate(value) {
  const locale = getLanguage() === 'ru' ? 'ru-RU' : 'en-GB';
  return new Date(value).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' });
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
    main.replaceChildren();
    const box = el('div', 'container');
    const notice = el('div', 'notice', t(role === 'investor' ? 'auth.investorOnly' : 'auth.businessOnly'));
    box.append(notice);
    main.append(box);
    return null;
  }
  return user;
}

// Show a message above a form or list. type: "error" | "success" | ""
function showNotice(container, message, type) {
  container.replaceChildren();
  if (!message) return;
  const notice = el('div', `notice${type ? ' notice-' + type : ''}`, message);
  notice.setAttribute('role', type === 'error' ? 'alert' : 'status');
  container.append(notice);
}

// ---------------------------------------------------------------------
// Start
// ---------------------------------------------------------------------
renderHeader();
renderFooter();
setupTheme();
setupBurger();
setupLanguage();
renderAccount();
updateWatchCount();
translatePage();
