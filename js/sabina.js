// =====================================================================
// sabina.js — owner: Sabina
//
// Graded features:
//   R1 · Burger menu: on phones the ☰ button opens and closes the menu
//   R2 · Dark / light theme, remembered in localStorage
//
// Also: the live numbers on the entry page (index.html).
// The header itself (with the buttons) is built in anushervon.js.
// =====================================================================

const THEME_KEY = 'ules-theme';


// ---------------------------------------------------------------------
// R1 · Burger menu
// Clicking the button toggles the class "open" on the menu.
// Clicking a link inside the open menu, or pressing Escape, closes it.
// ---------------------------------------------------------------------
function setupBurger() {
  const burger = document.getElementById('burger');
  const menu = document.getElementById('main-nav');

  function setMenu(open) {
    menu.classList.toggle('open', open);
    burger.setAttribute('aria-expanded', String(open));
    burger.innerHTML = open ? ICONS.close : ICONS.menu;   // our own icons, not user text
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
// R2 · Dark / light theme
// Toggles the class "dark" on <body> and saves the choice in
// localStorage, so every page and every reload uses it.
// ---------------------------------------------------------------------
function applyTheme(theme) {
  document.body.classList.toggle('dark', theme === 'dark');
  const button = document.getElementById('theme-toggle');
  button.innerHTML = theme === 'dark' ? ICONS.sun : ICONS.moon;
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
// Entry page: live platform numbers.
// Loaded from the server; if it is off, counted from the demo list.
// ---------------------------------------------------------------------
function initEntryPage() {
  let stats = null;

  function showStats() {
    document.getElementById('stat-raising').textContent = stats.raising;
    document.getElementById('stat-investors').textContent = stats.investors.toLocaleString(locale());
    document.getElementById('stat-raised').textContent = moneyShort(stats.total_raised);
  }

  async function loadStats() {
    try {
      stats = await api('/api/stats');
    } catch {
      stats = {
        raising: SAMPLE_COMPANIES.filter((c) => c.status === 'raising').length,
        investors: SAMPLE_COMPANIES.reduce((sum, c) => sum + c.investors, 0),
        total_raised: SAMPLE_COMPANIES.reduce((sum, c) => sum + c.raised, 0),
      };
    }
    showStats();
  }

  // Numbers are written differently in Russian, so redraw on language change
  document.addEventListener('languagechange', () => {
    if (stats) showStats();
  });

  loadStats();
}


// ---------------------------------------------------------------------
// Start
// ---------------------------------------------------------------------
document.addEventListener('DOMContentLoaded', () => {
  setupBurger();
  setupTheme();
  if (currentPage() === 'index.html') initEntryPage();
});
