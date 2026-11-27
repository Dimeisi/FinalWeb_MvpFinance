// =====================================================================
// portfolio.js — the investor's investments and certificates
// =====================================================================

let investments = null;
const box = document.getElementById('portfolio');
const notice = document.getElementById('portfolio-notice');

function summaryCard(value, label) {
  const card = el('div', 'panel');
  card.append(el('strong', '', value), el('span', '', label));
  return card;
}

// One row of the table
function investmentRow(inv) {
  const row = document.createElement('tr');

  const companyCell = document.createElement('td');
  const link = el('a', '', inv.company_name);
  link.href = `company.html?id=${inv.company_id}`;
  companyCell.append(link);

  const statusCell = document.createElement('td');
  statusCell.append(el('span', `status status-${inv.status === 'paid' ? 'raising' : 'under_review'}`, t(`investment.${inv.status}`)));

  const actionCell = document.createElement('td');
  if (inv.status === 'paid') {
    const download = el('button', 'link-btn', t('portfolio.download'));
    download.type = 'button';
    download.addEventListener('click', () => {
      downloadFile(`/api/investments/${inv.id}/certificate`, `Ules-certificate-${inv.certificate_no}.pdf`)
        .catch((err) => showNotice(notice, err.message, 'error'));
    });
    actionCell.append(download);
  } else {
    const pay = el('a', '', t('portfolio.completePayment'));
    pay.href = `payment.html?ref=${encodeURIComponent(inv.payment_ref)}`;
    actionCell.append(pay);
  }

  row.append(
    companyCell,
    el('td', 'num', moneyFull(inv.amount)),
    el('td', 'num', percent(inv.equity_pct, 4)),
    statusCell,
    el('td', '', formatDate(inv.paid_at || inv.created_at)),
    actionCell,
  );
  return row;
}

function renderPortfolio() {
  box.replaceChildren();

  if (investments.length === 0) {
    const empty = el('div', 'empty');
    empty.append(el('p', '', t('portfolio.empty')));
    const link = el('a', 'btn btn-primary', t('entry.investCta'));
    link.href = 'marketplace.html';
    empty.append(link);
    box.append(empty);
    return;
  }

  const paid = investments.filter((inv) => inv.status === 'paid');
  const total = paid.reduce((sum, inv) => sum + inv.amount, 0);
  const companies = new Set(paid.map((inv) => inv.company_id)).size;

  const summary = el('div', 'summary-row');
  summary.append(
    summaryCard(moneyFull(total), t('portfolio.total')),
    summaryCard(String(companies), t('portfolio.companies')),
    summaryCard(String(paid.length), t('portfolio.certificates')),
  );

  const table = document.createElement('table');
  const head = document.createElement('thead');
  const headRow = document.createElement('tr');
  const columns = [
    ['portfolio.colCompany', ''], ['portfolio.colAmount', 'num'], ['portfolio.colShare', 'num'],
    ['portfolio.colStatus', ''], ['portfolio.colDate', ''], ['portfolio.colCertificate', ''],
  ];
  for (const [key, cls] of columns) {
    const th = el('th', cls, t(key));
    th.scope = 'col';
    headRow.append(th);
  }
  head.append(headRow);

  const body = document.createElement('tbody');
  investments.forEach((inv) => body.append(investmentRow(inv)));
  table.append(head, body);

  const wrap = el('div', 'table-wrap');
  wrap.append(table);
  box.append(summary, wrap);
}

async function init() {
  if (!requireUser('investor')) return;
  try {
    investments = (await api('/api/investments')).investments;
    renderPortfolio();
  } catch (err) {
    box.replaceChildren();
    showNotice(notice, err.message, 'error');
  }
}

document.addEventListener('languagechange', () => {
  if (investments) renderPortfolio();
});

init();
