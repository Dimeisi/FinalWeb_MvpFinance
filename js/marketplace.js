// =====================================================================
// marketplace.js — the list of businesses
//   R3 · Cards built from data (fetch + async/await), with search and
//        industry filter, and a message when nothing matches
//   E1 · Sort the cards (raised, valuation, name — both directions)
// =====================================================================

let allCompanies = [];          // everything loaded from the server
let activeIndustry = 'all';     // the industry chip that is pressed

const cardsBox = document.getElementById('cards');
const searchInput = document.getElementById('search');
const statusSelect = document.getElementById('status-filter');
const sortSelect = document.getElementById('sort');
const countText = document.getElementById('result-count');
const noticeBox = document.getElementById('market-notice');

// ---- Industry filter buttons ----
function renderChips() {
  const box = document.getElementById('industry-chips');
  box.replaceChildren();
  for (const industry of ['all', ...INDUSTRIES]) {
    const chip = el('button', 'chip', t(industry === 'all' ? 'market.allIndustries' : `industry.${industry}`));
    chip.type = 'button';
    chip.dataset.industry = industry;
    chip.setAttribute('aria-pressed', String(industry === activeIndustry));
    box.append(chip);
  }
}

document.getElementById('industry-chips').addEventListener('click', (event) => {
  const chip = event.target.closest('.chip');
  if (!chip) return;
  activeIndustry = chip.dataset.industry;
  document.querySelectorAll('.chip').forEach((c) => {
    c.setAttribute('aria-pressed', String(c === chip));
  });
  renderCards();
});

// ---- R3: which companies match the search and filters ----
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

// ---- E1: sorting ----
function sortCompanies(list, sortBy) {
  const sorted = [...list];   // copy, so the original order is kept for "Recommended"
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

// ---- Draw the cards ----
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

// ---- Load data ----
async function init() {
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

searchInput.addEventListener('input', renderCards);
statusSelect.addEventListener('change', renderCards);
sortSelect.addEventListener('change', renderCards);
document.addEventListener('languagechange', () => {
  renderChips();
  if (allCompanies.length > 0) renderCards();
});

init();
