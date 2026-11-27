// =====================================================================
// watchlist.js — shows the companies saved with the heart button
// (the ids are stored in localStorage by common.js)
// =====================================================================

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

  // When a heart is clicked here, the card disappears from the list
  companies.forEach((company) => cardsBox.append(renderCompanyCard(company, renderWatchlist)));
}

async function init() {
  try {
    allCompanies = (await loadCompanies()).companies;
    renderWatchlist();
  } catch {
    cardsBox.replaceChildren(el('div', 'notice notice-error', t('market.loadError')));
  }
}

document.addEventListener('languagechange', () => {
  if (allCompanies.length > 0) renderWatchlist();
});

init();
