// =====================================================================
// cards.js — builds one company card. Used by the marketplace and the
// watchlist. Everything is created with createElement + textContent.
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

// E2 · Heart button that adds the company to the watchlist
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

  // Facts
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

// Loads every listed company: from the server, or from the local JSON
// file if the server cannot be reached. Returns { companies, offline }.
async function loadCompanies() {
  try {
    const data = await api('/api/companies');
    return { companies: data.companies, offline: false };
  } catch {
    const response = await fetch('data/companies.json');
    if (!response.ok) throw new Error('No data');
    return { companies: await response.json(), offline: true };
  }
}
