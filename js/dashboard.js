// =====================================================================
// dashboard.js — the business sees its listing, progress and investors
// =====================================================================

let dashboard = null;
let refreshTimer = null;
const box = document.getElementById('dashboard');
const notice = document.getElementById('dash-notice');

function summaryCard(value, label) {
  const card = el('div', 'panel');
  card.append(el('strong', '', value), el('span', '', label));
  return card;
}

function renderNoListing() {
  document.getElementById('dash-status').textContent = '';
  const empty = el('div', 'empty');
  empty.append(el('p', '', t('dash.noListing')));
  const link = el('a', 'btn btn-primary', t('entry.raiseCta'));
  link.href = 'listing-new.html';
  empty.append(link);
  box.replaceChildren(empty);
}

function investorsTable(investments) {
  if (investments.length === 0) return el('p', 'muted', t('dash.noInvestors'));

  const table = document.createElement('table');
  const headRow = document.createElement('tr');
  [['dash.colInvestor', ''], ['portfolio.colAmount', 'num'], ['portfolio.colShare', 'num'], ['portfolio.colDate', '']]
    .forEach(([key, cls]) => {
      const th = el('th', cls, t(key));
      th.scope = 'col';
      headRow.append(th);
    });
  const head = document.createElement('thead');
  head.append(headRow);

  const body = document.createElement('tbody');
  for (const inv of investments) {
    const row = document.createElement('tr');
    row.append(
      el('td', '', inv.full_name),   // the investor's name, typed by them: textContent
      el('td', 'num', moneyFull(inv.amount)),
      el('td', 'num', percent(inv.equity_pct, 4)),
      el('td', '', formatDate(inv.paid_at)),
    );
    body.append(row);
  }
  table.append(head, body);
  const wrap = el('div', 'table-wrap');
  wrap.append(table);
  return wrap;
}

function renderDashboard() {
  const { company, investments } = dashboard;
  if (!company) return renderNoListing();

  document.getElementById('dash-title').textContent = company.name;
  document.getElementById('dash-status').replaceChildren(createStatus(company.status));

  const parts = [];
  if (company.status === 'under_review') {
    const review = el('div', 'notice', t('dash.underReview'));
    parts.push(review);
  }

  const summary = el('div', 'summary-row');
  summary.append(
    summaryCard(moneyFull(company.raised), t('dash.raised')),
    summaryCard(moneyFull(company.funding_goal), t('dash.goal')),
    summaryCard(String(company.investors), t('dash.investors')),
    summaryCard(percent((company.raised / company.valuation) * 100, 2), t('dash.equitySold')),
  );
  parts.push(summary, createShareBar(company));

  const viewLink = el('p', 'dash-link');
  if (company.status !== 'under_review') {
    const link = el('a', '', t('dash.viewListing'));
    link.href = `company.html?id=${company.id}`;
    viewLink.append(link);
  }
  parts.push(viewLink);

  const investorsSection = el('section');
  investorsSection.append(el('h2', '', t('dash.recentInvestors')), investorsTable(investments));
  parts.push(investorsSection);

  box.replaceChildren(...parts);
}

async function loadDashboard() {
  try {
    dashboard = await api('/api/dashboard');
    renderDashboard();
    // While the listing is being reviewed, check again every 20 seconds
    clearTimeout(refreshTimer);
    if (dashboard.company && dashboard.company.status === 'under_review') {
      refreshTimer = setTimeout(loadDashboard, 20000);
    }
  } catch (err) {
    box.replaceChildren();
    showNotice(notice, err.message, 'error');
  }
}

document.addEventListener('languagechange', () => {
  if (dashboard) renderDashboard();
});

if (requireUser('business')) loadDashboard();
