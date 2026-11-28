// =====================================================================
// assem.js — owner: Assem
//
// Graded features:
//   Favourites · Watchlist: the ♡ button on each card saves the company
//                in localStorage; the header shows how many are saved;
//                watchlist.html lists them.
//   Calculator · Equity calculator: while an amount is typed, shows live
//                (with the "input" event) what share of the company that
//                money buys. Used on company.html and invest.html.
// =====================================================================

const WATCH_KEY = 'ules-watchlist';


// ---------------------------------------------------------------------
// Favourites · storage
// The watchlist is an array of company ids, saved as text in
// localStorage, e.g. "[3,8]".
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

// The small number on the ♡ icon in the header
function updateWatchCount() {
  const badge = document.getElementById('watch-count');
  const count = getWatchlist().length;
  badge.textContent = count;
  badge.classList.toggle('hidden', count === 0);
}


// ---------------------------------------------------------------------
// Favourites · the ♡ button on every company card
// onChange is called after a click (the watchlist page uses it to
// remove the card from the list).
// ---------------------------------------------------------------------
function createSaveButton(company, onChange) {
  const button = el('button', 'save-btn');
  button.type = 'button';
  button.innerHTML = ICONS.heart;   // our own icon, not user text

  function refresh() {
    const saved = isWatched(company.id);
    button.setAttribute('aria-pressed', String(saved));
    button.setAttribute('aria-label', `${t(saved ? 'card.unsave' : 'card.save')}: ${company.name}`);
  }

  button.addEventListener('click', () => {
    toggleWatch(company.id);
    refresh();
    if (onChange) onChange();
  });
  refresh();
  return button;
}


// ---------------------------------------------------------------------
// Favourites · watchlist.html shows the saved companies
// ---------------------------------------------------------------------
function initWatchlistPage() {
  let allCompanies = [];
  const cardsBox = document.getElementById('cards');

  function renderWatchlist() {
    const saved = getWatchlist();
    const companies = allCompanies.filter((company) => saved.includes(company.id));
    cardsBox.replaceChildren();

    if (companies.length === 0) {
      const empty = el('div', 'empty');
      empty.append(el('p', '', t('watch.empty')));
      const link = el('a', 'btn btn-primary', t('entry.investCta'));
      link.href = 'marketplace.html';
      empty.append(link);
      cardsBox.append(empty);
      return;
    }

    // When a heart is clicked here, the list is drawn again without that card
    companies.forEach((company) => cardsBox.append(renderCompanyCard(company, renderWatchlist)));
  }

  async function load() {
    allCompanies = (await loadCompanies()).companies;
    renderWatchlist();
  }

  document.addEventListener('languagechange', () => {
    if (allCompanies.length > 0) renderWatchlist();
  });

  load();
}


// ---------------------------------------------------------------------
// Calculator · equity share
// Share of the company in percent = amount ÷ valuation × 100
// Example: ₸1,000,000 into a company valued at ₸500,000,000 → 0.2%
// ---------------------------------------------------------------------
function equityShare(amount, valuation) {
  return (amount / valuation) * 100;
}

// Checks the amount against the company's rules. Returns an error message or "".
function checkAmount(amount, company) {
  const left = company.funding_goal - company.raised;
  if (!amount) return '';
  if (amount < company.min_investment) return t('calc.tooLow').replace('{min}', moneyFull(company.min_investment));
  if (amount > left) return t('calc.tooHigh').replace('{left}', moneyFull(left));
  return '';
}

// Connects an <input> to the result elements and updates them on every keystroke.
// elements = { input, share, text, error }
function setupCalculator(elements, company) {
  function update() {
    const amount = Number(elements.input.value);
    const share = amount > 0 ? equityShare(amount, company.valuation) : 0;

    elements.share.textContent = percent(share, 4);
    elements.text.textContent = amount > 0
      ? t('calc.result').replace('{amount}', moneyFull(amount)).replace('{company}', company.name)
      : t('calc.prompt');

    const error = checkAmount(amount, company);
    elements.error.textContent = error;
    elements.input.closest('.field').classList.toggle('is-invalid', error !== '');
  }

  elements.input.addEventListener('input', update);   // "input" fires on every change
  document.addEventListener('languagechange', update);
  update();
}


// ---------------------------------------------------------------------
// Start
// ---------------------------------------------------------------------
document.addEventListener('DOMContentLoaded', () => {
  updateWatchCount();
  if (currentPage() === 'watchlist.html') initWatchlistPage();
});
