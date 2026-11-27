// =====================================================================
// company.js — one company's page: details, funding, watchlist button,
// equity calculator, and the "Invest" button.
// =====================================================================

let company = null;

const $ = (id) => document.getElementById(id);

// Loads the company from the server, or from local data if offline
async function loadCompany(id) {
  try {
    const data = await api(`/api/companies/${id}`);
    return data.company;
  } catch (err) {
    if (err.status === 404) return null;
    const { companies } = await loadCompanies();
    return companies.find((c) => c.id === Number(id)) || null;
  }
}

function fillPage() {
  document.title = `${company.name} — Üles`;

  const mono = $('c-monogram');
  mono.className = `monogram cover-${company.cover}`;
  mono.textContent = company.name.charAt(0);

  $('c-name').textContent = company.name;
  $('c-meta').textContent = `${t(`industry.${company.industry}`)}, ${company.city}`;
  $('c-tagline').textContent = company.tagline;
  $('c-description').textContent = company.description;
  $('c-funds').textContent = company.use_of_funds;

  $('c-valuation').textContent = moneyFull(company.valuation);
  $('c-equity').textContent = percent(equityOffered(company));
  $('c-min').textContent = moneyFull(company.min_investment);
  $('c-stage').textContent = t(`stage.${company.stage}`);
  $('c-founded').textContent = company.founded || '—';
  $('c-employees').textContent = company.employees || '—';

  // Funding panel
  $('c-status').replaceChildren(createStatus(company.status));
  $('c-raised').textContent = moneyFull(company.raised);
  $('c-goal').textContent = t('company.goal').replace('{goal}', moneyFull(company.funding_goal));
  $('c-bar').replaceChildren(createShareBar(company));
  $('c-progress').textContent = t('company.progress')
    .replace('{pct}', progressOf(company))
    .replace('{n}', company.investors);

  const investBtn = $('invest-btn');
  if (company.status === 'raising') {
    investBtn.href = `invest.html?id=${company.id}`;
    investBtn.classList.remove('hidden');
  } else {
    investBtn.classList.add('hidden');
  }
  refreshWatchButton();
}

function refreshWatchButton() {
  $('watch-btn').textContent = t(isWatched(company.id) ? 'company.unsave' : 'company.save');
}

async function init() {
  const id = getParam('id');
  company = id ? await loadCompany(id) : null;
  $('loading').classList.add('hidden');

  if (!company) {
    showNotice($('page-notice'), t('company.notFound'), 'error');
    return;
  }

  fillPage();
  $('company').classList.remove('hidden');

  $('watch-btn').addEventListener('click', () => {
    toggleWatch(company.id);
    refreshWatchButton();
  });

  const amountInput = $('calc-amount');
  amountInput.value = company.min_investment;
  amountInput.min = company.min_investment;
  setupCalculator({
    input: amountInput,
    share: $('calc-share'),
    text: $('calc-text'),
    error: $('calc-error'),
  }, company);
}

document.addEventListener('languagechange', () => {
  if (company) fillPage();
});

init();
