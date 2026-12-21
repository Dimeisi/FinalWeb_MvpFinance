// =====================================================================
// assem.js — owner: Assem
//
// Graded features:
//   R2   · Dark / light theme: the class "dark" on <body>, saved in
//          localStorage                                    → every page
//   E1   · Tabs (company page) and accordion (FAQ on the home and
//          raise pages)
//
// Also: scroll animations, the EN / RU switch, the home page, and the
// start of every page (section 5).
// =====================================================================


// =====================================================================
// 1. R2 · Theme, E1 · Tabs and FAQ, animations, language
// =====================================================================
const THEME_KEY = 'ortaq-theme';

// Icons for the theme button
ICONS.moon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z"/></svg>';
ICONS.sun = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';


// ---------------------------------------------------------------------
// Dark / light theme
// Toggles the class "dark" on <body> and saves the choice in
// localStorage, so every page and every reload uses it.
// The colours for both themes are in css/styles.css.
// ---------------------------------------------------------------------
function applyTheme(theme) {
  document.documentElement.classList.toggle('dark', theme === 'dark');
  document.body.classList.toggle('dark', theme === 'dark');
  const button = document.getElementById('theme-toggle');
  button.innerHTML = theme === 'dark' ? ICONS.sun : ICONS.moon;   // our own icons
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
// Tabs · company page
// Each tab button has aria-controls="panel-…". Clicking a tab shows its
// panel and hides the others.
// ---------------------------------------------------------------------
function setupTabs() {
  const tabs = document.querySelectorAll('.tab');

  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      tabs.forEach((other) => {
        const selected = other === tab;
        other.setAttribute('aria-selected', String(selected));
        document.getElementById(other.getAttribute('aria-controls')).classList.toggle('hidden', !selected);
      });
    });
  });
}


// ---------------------------------------------------------------------
// Accordion · FAQ
// Clicking a question shows its answer and hides the others.
// ---------------------------------------------------------------------
function setupFaq() {
  const faqItems = document.querySelectorAll('.faq-item');

  function openFaqItem(itemToOpen) {
    faqItems.forEach((item) => {
      // Open the clicked one (or close it if it was already open); close all others
      const open = item === itemToOpen && !item.classList.contains('open');
      item.classList.toggle('open', open);
      item.querySelector('.faq-question').setAttribute('aria-expanded', String(open));
      item.querySelector('.faq-answer').inert = !open;   // a closed answer is skipped by screen readers too
    });
  }

  faqItems.forEach((item) => {
    item.querySelector('.faq-question').addEventListener('click', () => openFaqItem(item));
    item.querySelector('.faq-answer').inert = !item.classList.contains('open');
  });
}


// ---------------------------------------------------------------------
// Scroll animations
// Every section of the page starts slightly lower and transparent
// (class "reveal"). IntersectionObserver tells us when a section comes
// into view; then the class "visible" lets CSS slide it into place.
// ---------------------------------------------------------------------
function setupReveal() {
  // Only the two landing pages animate; task pages (forms, tables) appear at once
  if (!['home', 'raise'].includes(document.body.dataset.page)) return;
  const sections = document.querySelectorAll('main .band');

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        observer.unobserve(entry.target);   // animate only once
      }
    });
  }, { threshold: 0.12 });

  sections.forEach((section) => {
    section.classList.add('reveal');
    observer.observe(section);
  });
}


// ---------------------------------------------------------------------
// Language switch (EN / RU)
// Saves the language, translates the page (translations.js) and sends
// a "languagechange" event so pages built by JavaScript draw themselves
// again in the new language.
// ---------------------------------------------------------------------
function setupLanguage() {
  const button = document.getElementById('lang-toggle');
  button.addEventListener('click', () => {
    setLanguage(getLanguage() === 'en' ? 'ru' : 'en');
    button.textContent = t('header.langButton');
    button.setAttribute('aria-label', `${t('header.langButton')}: ${t('header.language')}`);
    document.dispatchEvent(new Event('languagechange'));
  });
}


// =====================================================================
// 2. Home page
// =====================================================================


// =====================================================================
// Home page — home page: platform numbers, the three rounds closest
// to their goal, and money raised per industry. All from the database.
// =====================================================================

function initHomePage() {
  let stats = null;
  let featured = [];
  const featuredBox = document.getElementById('featured');

  function showStats() {
    document.getElementById('stat-raising').textContent = stats.raising.toLocaleString(locale());
    document.getElementById('stat-investors').textContent = stats.investments.toLocaleString(locale());
    document.getElementById('stat-raised').textContent = moneyShort(stats.total_raised);

    // Money raised in each industry, biggest first (the query groups by industry)
    renderBarChart(document.getElementById('industry-chart'), stats.industries.slice(0, 6).map((row) => ({
      label: t(`industry.${row.industry}`), value: row.raised, text: moneyShort(row.raised),
    })));
  }

  function showFeatured() {
    featuredBox.replaceChildren(...featured.map((company) => renderCompanyCard(company)));
  }

  async function loadStats() {
    stats = await api('/api/stats');
    showStats();
  }

  // The three open rounds that are closest to their goal
  async function loadFeatured() {
    featured = (await loadCompanies({ status: 'raising', sort: 'progress_desc', limit: 3 })).companies;
    showFeatured();
  }

  // Numbers are written differently in Russian, so redraw on language change
  document.addEventListener('languagechange', () => {
    if (stats) showStats();
    if (featured.length > 0) showFeatured();
  });

  // If the server does not answer, say so instead of "Loading…" forever
  async function start() {
    try {
      await Promise.all([loadStats(), loadFeatured()]);
    } catch (error) {
      showNotice(featuredBox, error.message, 'error');
    }
  }

  start();
}


// =====================================================================
// 5. Start
// =====================================================================

// Each page's own start function, by <body data-page="…">
const PAGE_STARTS = {
  home: () => initHomePage(),
  marketplace: () => initMarketplace(),
  company: () => initCompanyPage(),
  portfolio: () => initPortfolioPage(),
  raise: () => initRaisePage(),
  register: () => initRegisterPage(),
  login: () => initLoginPage(),
  listing: () => initListingPage(),
  dashboard: () => initDashboardPage(),
  invest: () => initInvestPage(),
  payment: () => initPaymentPage(),
  profile: () => initProfilePage(),
  watchlist: () => initWatchlistPage(),
};

document.addEventListener('DOMContentLoaded', () => {
  renderHeader();
  renderFooter();
  renderAccount();
  applyRoleVisibility();
  translatePage();
  setupBurger();
  setupTheme();
  setupLanguage();
  setupTabs();   // does nothing on pages without tabs
  setupFaq();    // does nothing on pages without FAQ items
  setupReveal();
  loadWatchlist();   // the investor's saved companies, from the database

  const start = PAGE_STARTS[document.body.dataset.page];
  if (start) start();
});

// Menu and account buttons are drawn by JavaScript, so redraw them
// when the language changes
document.addEventListener('languagechange', () => {
  renderNav();
  renderAccount();
});
