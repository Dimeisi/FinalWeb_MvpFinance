// =====================================================================
// payment.js — the demo bank page. "Pay" confirms the payment on the
// server, which marks the investment as paid and issues a certificate.
// =====================================================================

let investment = null;
const ref = getParam('ref');

function fillPayment() {
  document.getElementById('pay-company').textContent = investment.company_name;
  document.getElementById('pay-share').textContent = percent(investment.equity_pct, 4);
  document.getElementById('pay-ref').textContent = investment.payment_ref;
  document.getElementById('pay-amount').textContent = moneyFull(investment.amount);
  document.getElementById('pay-btn').textContent = t('pay.pay').replace('{amount}', moneyFull(investment.amount));
}

function showDone(success, certificateNo, investmentId) {
  document.getElementById('pay-card').classList.add('hidden');
  document.getElementById('pay-done').classList.remove('hidden');
  document.getElementById('done-title').textContent = t(success ? 'pay.successTitle' : 'pay.failTitle');
  document.getElementById('done-text').textContent = success
    ? t('pay.successText').replace('{company}', investment.company_name).replace('{cert}', certificateNo)
    : t('pay.failText');

  const actions = document.getElementById('done-actions');
  actions.replaceChildren();
  if (success) {
    const download = el('button', 'btn btn-primary', t('portfolio.download'));
    download.type = 'button';
    download.addEventListener('click', () => {
      downloadFile(`/api/investments/${investmentId}/certificate`, `Ules-certificate-${certificateNo}.pdf`)
        .catch((err) => showNotice(document.getElementById('pay-notice'), err.message, 'error'));
    });
    const portfolio = el('a', 'btn btn-outline', t('pay.toPortfolio'));
    portfolio.href = 'portfolio.html';
    actions.append(download, portfolio);
  } else {
    const back = el('a', 'btn btn-outline', t('pay.backToCompany'));
    back.href = `company.html?id=${investment.company_id}`;
    actions.append(back);
  }
}

async function confirmPayment(success) {
  document.getElementById('pay-btn').disabled = true;
  document.getElementById('cancel-btn').disabled = true;
  try {
    const result = await api('/api/payments/confirm', { method: 'POST', body: { ref, success } });
    showDone(result.status === 'paid', result.certificate_no, result.investment_id);
  } catch (err) {
    showNotice(document.getElementById('pay-notice'), err.message, 'error');
    document.getElementById('pay-btn').disabled = false;
    document.getElementById('cancel-btn').disabled = false;
  }
}

async function init() {
  if (!requireUser('investor')) return;
  try {
    investment = (await api(`/api/investments/ref/${encodeURIComponent(ref)}`)).investment;
  } catch (err) {
    showNotice(document.getElementById('pay-notice'), err.message, 'error');
    return;
  }
  if (investment.status !== 'pending') {
    showNotice(document.getElementById('pay-notice'), t('pay.alreadyDone'), '');
    return;
  }
  fillPayment();
  document.getElementById('pay-card').classList.remove('hidden');
  document.getElementById('pay-btn').addEventListener('click', () => confirmPayment(true));
  document.getElementById('cancel-btn').addEventListener('click', () => confirmPayment(false));
}

document.addEventListener('languagechange', () => {
  if (investment) fillPayment();
});

init();
