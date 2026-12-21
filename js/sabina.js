// =====================================================================
// sabina.js — owner: Sabina
//
// Graded features:
//   R1   · Burger menu: opens and closes on the phone; a link click or
//          Escape closes it                                → every page
//   E2   · Favourites (watchlist): the ♡ on every card saves a company,
//          the header shows how many are saved             → every page,
//          watchlist.html. Saved in the database (watchlist table).
//
// Also: the horizontal bar chart (home page, dashboard, portfolio).
// =====================================================================


// =====================================================================
// 1. R1 · Burger menu
// =====================================================================
// Icons for the burger button (the ICONS object is created in anushervon.js)
ICONS.menu = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>';
ICONS.close = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';


// ---------------------------------------------------------------------
// Burger menu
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
    const open = !menu.classList.contains('open');
    setMenu(open);
    // The menu comes before the button in the page, so move focus into it
    if (open) menu.querySelector('a')?.focus();
  });

  menu.addEventListener('click', (event) => {
    if (event.target.closest('a')) setMenu(false);
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && menu.classList.contains('open')) {
      setMenu(false);
      burger.focus();
    }
  });
}


// =====================================================================
// 2. E2 · Favourites (watchlist)
// =====================================================================
// ---------------------------------------------------------------------
// Watchlist · who may save
// Only investors have a watchlist. A guest who clicks ♡ goes to the
// login page and comes back here afterwards. Returns true if allowed.
// ---------------------------------------------------------------------
function canWatch() {
  const role = getRole();
  if (role === 'guest') {
    location.href = `login.html?next=${encodeURIComponent(currentPage() + location.search)}`;
  }
  return role === 'investor';
}

// ---------------------------------------------------------------------
// Watchlist · storage
// Saved companies live in the database (watchlist table). The ids are
// loaded once when the page opens and kept in a Set for quick checks.
// ---------------------------------------------------------------------
let watchedIds = new Set();

async function loadWatchlist() {
  if (getRole() !== 'investor') return;
  try {
    watchedIds = new Set((await api('/api/watchlist')).ids);
  } catch {
    watchedIds = new Set();
  }
  updateWatchCount();
  document.dispatchEvent(new Event('watchlistchange'));
}

function isWatched(id) {
  return watchedIds.has(id);
}

// Adds the company if it is not saved yet, removes it if it is. Returns the new state.
async function toggleWatch(id) {
  const watched = isWatched(id);
  await api(`/api/watchlist/${id}`, { method: watched ? 'DELETE' : 'PUT' });
  if (watched) watchedIds.delete(id); else watchedIds.add(id);
  updateWatchCount();
  return !watched;
}

// A short message at the bottom of the screen when saving fails
// (the card itself has no room for it). It disappears after 4 seconds.
function showWatchError(message) {
  const toast = el('div', 'notice notice-error toast', message);
  toast.setAttribute('role', 'alert');
  document.body.append(toast);
  setTimeout(() => toast.remove(), 4000);
}

// The small number on the ♡ icon in the header
function updateWatchCount() {
  const badge = document.getElementById('watch-count');
  badge.textContent = watchedIds.size;
  badge.classList.toggle('hidden', watchedIds.size === 0);
}


// ---------------------------------------------------------------------
// Watchlist · the ♡ button on every company card
// onChange is called after a click (the watchlist page uses it to
// remove the card from the list).
// ---------------------------------------------------------------------
function createSaveButton(company, onChange) {
  const button = el('button', 'save-btn');
  button.type = 'button';
  if (getRole() === 'business') button.classList.add('hidden');   // businesses do not save companies
  button.innerHTML = ICONS.heart;   // our own icon, not user text

  function refresh() {
    const saved = isWatched(company.id);
    button.setAttribute('aria-pressed', String(saved));
    button.setAttribute('aria-label', `${t(saved ? 'card.unsave' : 'card.save')}: ${company.name}`);
  }

  button.addEventListener('click', async () => {
    if (!canWatch()) return;
    button.disabled = true;
    try {
      await toggleWatch(company.id);
      refresh();
      if (onChange) onChange();
    } catch (error) {
      showWatchError(error.message);   // e.g. the server stopped
    } finally {
      button.disabled = false;
    }
  });
  document.addEventListener('watchlistchange', refresh);
  refresh();
  return button;
}


// =====================================================================
// Watchlist page — the investor's saved companies
// =====================================================================

// The saved companies come from GET /api/watchlist (the watchlist table
// joined to the company_cards view).
function initWatchlistPage() {
  let allCompanies = [];
  const cardsBox = document.getElementById('cards');

  function renderWatchlist() {
    const companies = allCompanies.filter((company) => isWatched(company.id));
    cardsBox.replaceChildren();

    if (companies.length === 0) {
      const empty = el('div', 'empty');
      empty.append(el('p', '', t('watch.empty')));
      const link = el('a', 'btn btn-primary', t('home.ctaInvest'));
      link.href = 'marketplace.html';
      empty.append(link);
      cardsBox.append(empty);
      return;
    }

    // When a heart is clicked here, the list is drawn again without that card
    companies.forEach((company) => cardsBox.append(renderCompanyCard(company, renderWatchlist)));
  }

  async function load() {
    if (!requireUser('investor')) return;   // the watchlist needs an investor account
    try {
      allCompanies = (await api('/api/watchlist')).companies;
      renderWatchlist();
    } catch (error) {
      showNotice(cardsBox, error.message, 'error');
    }
  }

  document.addEventListener('languagechange', () => {
    if (allCompanies.length > 0) renderWatchlist();
  });

  load();
}


// =====================================================================
// 3. Bar chart
// =====================================================================
// A horizontal bar chart made of HTML rows.
// rows = [{ label, value, text }]; the longest bar fills the track.
function renderBarChart(box, rows) {
  const max = Math.max(...rows.map((row) => row.value), 1);
  box.replaceChildren(...rows.map((row) => {
    const line = el('div', 'bar-row');
    const track = el('span', 'bar-track');
    const fill = el('span', 'bar-fill');
    track.append(fill);
    line.append(el('span', '', row.label), track, el('strong', '', row.text));
    // set the width a moment later so the bar grows (CSS transition)
    requestAnimationFrame(() => { fill.style.width = `${(row.value / max) * 100}%`; });
    return line;
  }));
}
