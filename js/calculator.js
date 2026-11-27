// =====================================================================
// calculator.js — E3 · Equity calculator
// While the visitor types an amount, shows live what share of the
// company that money buys. Used on the company page and the invest page.
// =====================================================================

// Share of the company in percent: amount ÷ valuation × 100
// Example: ₸1,000,000 into a company valued at ₸500,000,000 → 0.2%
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
