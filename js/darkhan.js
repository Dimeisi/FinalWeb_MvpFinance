// =====================================================================
// darkhan.js — owner: Darkhan
//
// Graded features:
//   R4   · Registration form: checked in the browser (no reload, a message
//          next to each wrong field), then sent to the server with fetch,
//          POST and JSON; shows the server's answer      → register.html
//   E3   · Equity calculator: live share with the "input" event
//                                                  → company.html, invest.html
//
// Also: form helpers, log in, new listing, business dashboard, invest,
// payment (demo bank) and the profile page.
// =====================================================================


// =====================================================================
// 1. Form helpers
// Each field in the HTML looks like:
//   <div class="field"> <label/> <input id="email"/> <p class="field-error" id="email-error"></p> </div>
// =====================================================================
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_PATTERN = /^\+7\d{10}$/;   // +7 and 10 digits, spaces removed

// Shows (or clears, if message is "") the error under one field
function setFieldError(input, message) {
  const field = input.closest('.field');
  const errorBox = document.getElementById(`${input.id}-error`);
  errorBox.textContent = message;
  field.classList.toggle('is-invalid', message !== '');
  // Screen readers read the reason too: the error joins any hint the field already points to
  if (input.dataset.hintIds === undefined) input.dataset.hintIds = input.getAttribute('aria-describedby') || '';
  const hintIds = input.dataset.hintIds;
  if (message !== '') {
    input.setAttribute('aria-invalid', 'true');
    input.setAttribute('aria-describedby', `${hintIds} ${errorBox.id}`.trim());
  } else {
    input.removeAttribute('aria-invalid');
    if (hintIds) input.setAttribute('aria-describedby', hintIds); else input.removeAttribute('aria-describedby');
  }
}

function clearFieldErrors(form) {
  form.querySelectorAll('.field-error').forEach((box) => { box.textContent = ''; });
  form.querySelectorAll('.field').forEach((field) => field.classList.remove('is-invalid'));
  form.querySelectorAll('[aria-invalid]').forEach((input) => input.removeAttribute('aria-invalid'));
}

// Shows the per-field messages the server sent back (keys are field names).
// The server uses snake_case names, our inputs use kebab-case ids.
function showServerFieldErrors(form, fields) {
  for (const [name, message] of Object.entries(fields)) {
    const input = form.querySelector(`#${name.replaceAll('_', '-')}`);
    if (input) setFieldError(input, message);
  }
}

// Puts the cursor in the first field that has an error
function focusFirstError(form) {
  const first = form.querySelector('.field.is-invalid input, .field.is-invalid select, .field.is-invalid textarea');
  if (first) first.focus();
}

// Whole years between a birth date and today
function ageFrom(dateString) {
  const birth = new Date(dateString);
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const birthdayNotYet = today.getMonth() < birth.getMonth() ||
    (today.getMonth() === birth.getMonth() && today.getDate() < birth.getDate());
  if (birthdayNotYet) age -= 1;
  return age;
}

// Where to go after logging in: the page the visitor came from, if it is one of ours
function nextPage(fallback) {
  const next = getParam('next');
  return next && /^[a-z-]+\.html(\?[\w=&%-]*)?$/.test(next) ? next : fallback;
}

// Remove spaces, brackets and dashes: "+7 (701) 234-56-78" → "+77012345678"
function cleanPhone(value) {
  return value.replace(/[\s()-]/g, '');
}


// =====================================================================
// 2. E3 · Equity calculator
// While an amount is typed, shows live (with the "input" event) what
// share of the company that money buys. Used on company.html and invest.html.
//
// Share of the company in percent = amount ÷ valuation × 100
// Example: ₸1,000,000 into a company valued at ₸500,000,000 → 0.2%
// =====================================================================
function equityShare(amount, valuation) {
  return (amount / valuation) * 100;
}

// Checks the amount against the round's rules (the database checks them
// again in trigger T1). The last investor may take exactly what is left,
// even if it is below the minimum. Returns an error message or "".
function checkAmount(amount, company) {
  const left = company.funding_goal - company.raised;
  if (!amount) return '';
  if (amount < company.min_investment && amount !== left) return t('calc.tooLow').replace('{min}', moneyFull(company.min_investment));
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
    // A wrong amount buys nothing: the result box goes neutral instead of showing a share
    elements.share.closest('.calc-result').classList.toggle('is-off', error !== '');
    if (error !== '') {
      elements.share.textContent = '—';
      elements.text.textContent = t('calc.fix');
    }
  }

  elements.input.addEventListener('input', update);   // "input" fires on every change
  document.addEventListener('languagechange', update);
  update();
}


// =====================================================================
// 3. Pages
// =====================================================================


// =====================================================================
// Registration page (R4) — sign up in two steps: choose a role, then fill in details
// =====================================================================

function initRegisterPage() {
  const form = document.getElementById('register-form');
  const notice = document.getElementById('register-notice');
  const inputs = {
    firstName: document.getElementById('first-name'),
    lastName: document.getElementById('last-name'),
    middleName: document.getElementById('middle-name'),
    city: document.getElementById('city-id'),
    email: document.getElementById('email'),
    phone: document.getElementById('phone'),
    birthDate: document.getElementById('birth-date'),
    password: document.getElementById('password'),
    passwordRepeat: document.getElementById('password-repeat'),
    terms: document.getElementById('terms'),
  };

  const stepRole = document.getElementById('step-role');
  const stepDetails = document.getElementById('step-details');
  document.getElementById('login-link').href = `login.html${location.search}`;

  // Step 1 → step 2. The role must be chosen before the details form appears.
  function showStep(step) {
    stepRole.classList.toggle('hidden', step !== 1);
    stepDetails.classList.toggle('hidden', step !== 2);
  }

  function selectedRole() {
    const checked = form.querySelector('input[name="role"]:checked');
    return checked ? checked.value : '';
  }

  document.getElementById('role-next').addEventListener('click', () => {
    if (selectedRole() === '') {
      document.getElementById('role-error').textContent = t('register.errorRole');
      return;
    }
    document.getElementById('role-error').textContent = '';
    showStep(2);
    inputs.firstName.focus();
  });
  document.getElementById('role-back').addEventListener('click', () => showStep(1));

  // The city is optional. If the server does not answer, the list stays
  // empty and sending the form shows the server error (in submit).
  function fillCities() {
    fillCitySelect(inputs.city, 'form.cityNone').catch(() => {});
  }
  fillCities();
  document.addEventListener('languagechange', fillCities);

  // Coming from "Start investing" (register.html?role=investor): skip step 1
  const roleFromLink = getParam('role');
  if (roleFromLink === 'investor' || roleFromLink === 'business') {
    form.querySelector(`input[name="role"][value="${roleFromLink}"]`).checked = true;
    showStep(2);
  }

  // Returns true when every field is correct
  function validateRegisterForm() {
    clearFieldErrors(form);
    let ok = true;
    const fail = (input, key) => { setFieldError(input, t(key)); ok = false; };

    // Required fields: spaces only count as empty, so trim() first
    for (const input of [inputs.firstName, inputs.lastName]) {
      if (input.value.trim() === '') fail(input, 'form.errorNameEmpty');
      else if (input.value.trim().length < 2) fail(input, 'form.errorNameShort');
    }
    if (inputs.middleName.value.trim().length === 1) fail(inputs.middleName, 'form.errorNameShort');

    if (inputs.email.value.trim() === '') fail(inputs.email, 'form.errorEmailEmpty');
    else if (!EMAIL_PATTERN.test(inputs.email.value.trim())) fail(inputs.email, 'form.errorEmail');

    if (inputs.phone.value.trim() === '') fail(inputs.phone, 'form.errorPhoneEmpty');
    else if (!PHONE_PATTERN.test(cleanPhone(inputs.phone.value))) fail(inputs.phone, 'form.errorPhone');

    // Topic check: 18+
    if (inputs.birthDate.value === '') fail(inputs.birthDate, 'form.errorBirthEmpty');
    else if (new Date(inputs.birthDate.value) > new Date()) fail(inputs.birthDate, 'form.errorBirthFuture');
    else if (ageFrom(inputs.birthDate.value) < 18) fail(inputs.birthDate, 'form.errorAge');

    if (inputs.password.value.length < 8) fail(inputs.password, 'form.errorPassword');
    if (inputs.passwordRepeat.value !== inputs.password.value || inputs.passwordRepeat.value === '') {
      fail(inputs.passwordRepeat, 'form.errorPasswordMatch');
    }

    if (!inputs.terms.checked) fail(inputs.terms, 'form.errorTerms');
    return ok;
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();   // stop the browser from reloading the page
    showNotice(notice, '');

    if (!validateRegisterForm()) {
      focusFirstError(form);
      return;
    }

    const role = selectedRole();
    const button = document.getElementById('register-btn');
    button.disabled = true;
    try {
      const data = await api('/api/auth/register', {
        method: 'POST',
        body: {
          role,
          first_name: inputs.firstName.value.trim(),
          last_name: inputs.lastName.value.trim(),
          middle_name: inputs.middleName.value.trim(),
          city_id: inputs.city.value || null,
          email: inputs.email.value.trim(),
          phone: cleanPhone(inputs.phone.value),
          birth_date: inputs.birthDate.value,
          password: inputs.password.value,
        },
      });
      saveSession(data.token, data.user);
      form.reset();
      showNotice(notice, t('register.success'), 'success');
      // Give the visitor a moment to read the message, then continue
      const home = role === 'business' ? 'listing-new.html' : 'marketplace.html';
      setTimeout(() => { location.href = nextPage(home); }, 1500);
    } catch (err) {
      showNotice(notice, err.message, 'error');
      showServerFieldErrors(form, err.fields);
      button.disabled = false;
    }
  });
}


// =====================================================================
// Log in page — log in
// =====================================================================

function initLoginPage() {
  const form = document.getElementById('login-form');
  const emailInput = document.getElementById('email');
  const passwordInput = document.getElementById('password');
  const notice = document.getElementById('login-notice');

  // Keep the "come back to" page when switching to registration
  document.getElementById('register-link').href = `register.html${location.search}`;

  function validateLoginForm() {
    clearFieldErrors(form);
    let ok = true;
    if (emailInput.value.trim() === '') {
      setFieldError(emailInput, t('form.errorEmailEmpty'));
      ok = false;
    } else if (!EMAIL_PATTERN.test(emailInput.value.trim())) {
      setFieldError(emailInput, t('form.errorEmail'));
      ok = false;
    }
    if (passwordInput.value === '') {
      setFieldError(passwordInput, t('form.errorPasswordEmpty'));
      ok = false;
    }
    return ok;
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    showNotice(notice, '');
    if (!validateLoginForm()) {
      focusFirstError(form);
      return;
    }

    const button = document.getElementById('login-btn');
    button.disabled = true;
    try {
      const data = await api('/api/auth/login', {
        method: 'POST',
        body: { email: emailInput.value.trim(), password: passwordInput.value },
      });
      saveSession(data.token, data.user);
      const home = { business: 'dashboard.html', admin: 'admin/index.html' }[data.user.role] || 'marketplace.html';
      location.href = nextPage(home);
    } catch (err) {
      showNotice(notice, err.message, 'error');
      button.disabled = false;
    }
  });
}


// =====================================================================
// New listing page — a business applies for a funding round.
//
// Two cases:
//   * no company yet   → company details + round 1   (POST /api/companies)
//   * company exists,   → only the next round's terms (POST /api/companies/mine/rounds)
//     last round ended
// If a round is still open or under review, the business is sent to the
// dashboard instead (the database allows one open round per company).
//
// The equity offered is shown live while the goal and valuation are typed
// (goal ÷ valuation × 100). It must be between 1% and 49%.
// =====================================================================

function initListingPage() {
  const form = document.getElementById('listing-form');
  const field = (id) => document.getElementById(id);
  const goalInput = field('funding-goal');
  const valuationInput = field('valuation');
  const taglineInput = field('tagline');
  const notice = field('listing-notice');
  let hasCompany = false;

  function fillIndustryOptions() {
    const select = field('industry');
    const current = select.value;
    const placeholder = el('option', '', t('listing.choose'));
    placeholder.value = '';
    select.replaceChildren(placeholder, ...INDUSTRIES.map((industry) => {
      const option = el('option', '', t(`industry.${industry}`));
      option.value = industry;
      return option;
    }));
    select.value = current;
  }

  // Live preview of the share the business gives away
  function updateEquityPreview() {
    const goal = Number(goalInput.value);
    const valuation = Number(valuationInput.value);
    field('equity-preview').textContent = goal > 0 && valuation > 0
      ? t('listing.equityPreview').replace('{equity}', percent((goal / valuation) * 100, 2)).replace('{goal}', moneyFull(goal))
      : t('listing.equityEmpty');
  }

  function updateTaglineCount() {
    field('tagline-count').textContent = `${taglineInput.value.length} / 80`;
  }

  function validateListingForm() {
    clearFieldErrors(form);
    let ok = true;
    const fail = (input, message) => { setFieldError(input, message); ok = false; };
    const text = (id) => field(id).value.trim();

    if (!hasCompany) {
      if (text('name') === '') fail(field('name'), t('listing.errorName'));
      if (field('industry').value === '') fail(field('industry'), t('listing.errorIndustry'));
      if (field('city-id').value === '') fail(field('city-id'), t('listing.errorCityChoose'));
      const founded = Number(field('founded-year').value);
      if (field('founded-year').value !== '' && (founded < 1990 || founded > new Date().getFullYear())) {
        fail(field('founded-year'), t('listing.errorFounded').replace('{year}', new Date().getFullYear()));
      }
      const employees = Number(field('employees').value);
      if (field('employees').value !== '' && !(Number.isInteger(employees) && employees >= 1 && employees <= 100000)) {
        fail(field('employees'), t('listing.errorEmployees'));
      }
      if (text('tagline').length < 10) fail(taglineInput, t('listing.errorTagline'));
      if (text('description').length < 50) fail(field('description'), t('listing.errorDescription'));
    }

    if (field('stage').value === '') fail(field('stage'), t('listing.errorStage'));
    if (text('use-of-funds').length < 20) fail(field('use-of-funds'), t('listing.errorFunds'));
    const goal = Number(goalInput.value);
    const valuation = Number(valuationInput.value);
    const minimum = Number(field('min-investment').value);
    if (!(goal >= 1000000)) fail(goalInput, t('listing.errorGoal'));
    if (!(valuation > goal)) fail(valuationInput, t('listing.errorValuation'));
    else {
      const equity = (goal / valuation) * 100;
      if (equity < 1 || equity > 49) fail(valuationInput, t('listing.errorEquity'));
    }
    if (!(minimum >= 1000) || minimum > goal) fail(field('min-investment'), t('listing.errorMin'));
    return ok;
  }

  function roundTerms() {
    return {
      stage: field('stage').value,
      use_of_funds: field('use-of-funds').value.trim(),
      funding_goal: Number(goalInput.value),
      valuation: Number(valuationInput.value),
      min_investment: Number(field('min-investment').value),
      duration_days: Number(field('duration-days').value),
    };
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    showNotice(notice, '');
    if (!validateListingForm()) {
      focusFirstError(form);
      return;
    }

    const button = field('listing-btn');
    button.disabled = true;
    try {
      if (hasCompany) {
        await api('/api/companies/mine/rounds', { method: 'POST', body: roundTerms() });
      } else {
        await api('/api/companies', {
          method: 'POST',
          body: {
            name: field('name').value.trim(),
            industry: field('industry').value,
            city_id: Number(field('city-id').value),
            founded_year: field('founded-year').value || null,
            employees: field('employees').value || null,
            tagline: taglineInput.value.trim(),
            description: field('description').value.trim(),
            ...roundTerms(),
          },
        });
      }
      form.reset();
      showNotice(notice, t('listing.success'), 'success');
      setTimeout(() => { location.href = 'dashboard.html'; }, 1500);
    } catch (err) {
      showNotice(notice, err.message, 'error');
      showServerFieldErrors(form, err.fields);
      button.disabled = false;
    }
  });

  // "My listing": the company card as investors see it, plus the latest round
  function showOverview(company, rounds) {
    const latest = rounds[0];
    const status = latest.display_status;
    const card = { ...company, ...latest, id: company.id, status };
    field('listing-preview').replaceChildren(renderCompanyCard(card));

    field('round-title').textContent = t('company.roundNumber').replace('{n}', latest.round_number);
    field('round-status').replaceChildren(createStatus(status));
    field('round-facts').replaceChildren(
      createFact(t('company.goalLabel'), moneyFull(latest.funding_goal)),
      createFact(t('listing.raised'), moneyFull(latest.raised)),
      createFact(t('card.valuation'), moneyFull(latest.valuation)),
      createFact(t('card.equity'), percent(Number(latest.equity_offered_pct), 2)),
      createFact(t('card.min'), moneyFull(latest.min_investment)),
      createFact(t('listing.investorsCount'), String(latest.investor_count)),
    );
    if (latest.closes_at) field('round-facts').append(createFact(t('company.closes'), formatDate(latest.closes_at)));
    field('round-funds').textContent = latest.use_of_funds;

    const next = {
      under_review: t('listing.nextUnderReview'),
      raising: t('listing.nextRaising').replace('{date}', latest.closes_at ? formatDate(latest.closes_at) : ''),
      rejected: t('listing.nextRejected'),
    }[status] || t('listing.nextEnded');
    field('round-next').textContent = next;

    // The public page exists only once a round has been approved
    const actions = [];
    if (rounds.some((round) => ['raising', 'funded', 'closed'].includes(round.display_status))) {
      const view = el('a', 'btn btn-primary', t('listing.viewPublic'));
      view.href = `company.html?id=${company.id}`;
      actions.push(view);
    }
    const edit = el('a', 'btn btn-outline', t('listing.editText'));
    edit.href = 'profile.html';
    const dash = el('a', 'btn btn-outline', t('nav.dashboard'));
    dash.href = 'dashboard.html';
    actions.push(edit, dash);
    field('round-actions').replaceChildren(...actions);
    field('listing-overview').classList.remove('hidden');
  }

  function setHeading(titleText, leadText) {
    document.querySelector('[data-i18n="listing.title"]').textContent = titleText;
    document.querySelector('[data-i18n="listing.lead"]').textContent = leadText;
    document.title = `${titleText} — ORTAQ`;
  }

  let dashboard = null;
  function applyLanguage() {
    if (!dashboard || !dashboard.company) return;
    setHeading(t('listing.myTitle'), t('listing.myLead'));
    showOverview(dashboard.company, dashboard.rounds);
    field('next-round-title').textContent = t('listing.nextFormTitle').replace('{n}', (dashboard.rounds[0]?.round_number || 0) + 1);
  }

  async function load() {
    if (!requireUser('business')) return;
    try {
      dashboard = await api('/api/dashboard');
    } catch (err) {
      showNotice(notice, err.message, 'error');
      return;
    }
    if (dashboard.company && dashboard.rounds.length > 0) {
      applyLanguage();
      // A new round is allowed only after the last one has ended
      if (['under_review', 'raising'].includes(dashboard.rounds[0].display_status)) return;
      hasCompany = true;
      field('company-section').classList.add('hidden');
      field('next-round-title').classList.remove('hidden');
      document.querySelector('[data-i18n="listing.round"]').classList.add('hidden');   // the title above already says it
    }

    fillIndustryOptions();
    await fillCitySelect(field('city-id'));
    updateEquityPreview();
    updateTaglineCount();
    form.classList.remove('hidden');
  }

  goalInput.addEventListener('input', updateEquityPreview);
  valuationInput.addEventListener('input', updateEquityPreview);
  taglineInput.addEventListener('input', updateTaglineCount);
  document.addEventListener('languagechange', () => {
    fillIndustryOptions();
    fillCitySelect(field('city-id'));
    updateEquityPreview();
    applyLanguage();
  });

  load();
}


// =====================================================================
// Dashboard page — the business sees its company, the current
// round's progress, the investors of that round and all past rounds.
// GET /api/dashboard returns { company, rounds (newest first), investments }.
// =====================================================================

function initDashboardPage() {
  let dashboard = null;
  let refreshTimer = null;
  const box = document.getElementById('dashboard');
  const notice = document.getElementById('dash-notice');

  function renderNoListing() {
    document.getElementById('dash-status').textContent = '';
    const empty = el('div', 'empty');
    const steps = el('ol', 'dash-steps');
    for (let n = 1; n <= 4; n++) steps.append(el('li', '', t(`biz.step${n}`)));
    empty.append(el('p', '', t('dash.noListing')), steps);
    const link = el('a', 'btn btn-primary', t('entry.raiseCta'));
    link.href = 'listing-new.html';
    empty.append(link);
    box.replaceChildren(empty);
  }

  function table(columns, rows) {
    const headRow = document.createElement('tr');
    for (const [key, cls] of columns) {
      const th = el('th', cls, t(key));
      th.scope = 'col';
      headRow.append(th);
    }
    const head = document.createElement('thead');
    head.append(headRow);
    const body = document.createElement('tbody');
    body.append(...rows);
    const element = document.createElement('table');
    element.append(head, body);
    stackOnPhones(element);
    const wrap = el('div', 'table-wrap');
    wrap.append(element);
    return wrap;
  }

  // The first 20 investors; a button shows the rest
  const FIRST_INVESTORS = 20;
  let showAllInvestors = false;

  function investorsTable(allInvestments) {
    if (allInvestments.length === 0) return el('p', 'muted', t('dash.noInvestors'));
    const investments = showAllInvestors ? allInvestments : allInvestments.slice(0, FIRST_INVESTORS);
    const wrap = table(
      [['dash.colInvestor', ''], ['dash.colContact', ''], ['portfolio.colAmount', 'num'], ['portfolio.colShare', 'num'], ['portfolio.colDate', '']],
      investments.map((inv) => {
        const row = document.createElement('tr');
        row.append(
          el('td', '', `${inv.first_name} ${inv.last_name}`),   // typed by the investor: textContent
          el('td', '', `${inv.phone} · ${inv.email}`),
          el('td', 'num', moneyFull(inv.amount)),
          el('td', 'num', percent(inv.equity_pct, 4)),
          el('td', '', formatDate(inv.paid_at)),
        );
        return row;
      }),
    );
    if (investments.length === allInvestments.length) return wrap;
    const more = el('button', 'btn btn-outline dash-more', t('dash.showAll').replace('{n}', allInvestments.length));
    more.type = 'button';
    more.addEventListener('click', () => {
      showAllInvestors = true;
      renderDashboard();
    });
    const box2 = document.createElement('div');
    box2.append(wrap, more);
    return box2;
  }

  function roundsTable(rounds) {
    return table(
      [['company.round', ''], ['company.stage', ''], ['company.goalLabel', 'num'], ['dash.raised', 'num'], ['dash.investors', 'num'], ['market.status', ''], ['company.closes', '']],
      rounds.map((r) => {
        const row = document.createElement('tr');
        const status = document.createElement('td');
        status.append(createStatus(r.display_status));
        row.append(
          el('td', '', t('company.roundNumber').replace('{n}', r.round_number)),
          el('td', '', t(`stage.${r.stage}`)),
          el('td', 'num', moneyFull(r.funding_goal)),
          el('td', 'num', `${moneyFull(r.raised)} · ${Math.round(r.progress_pct)}%`),
          el('td', 'num', String(r.investor_count)),
          status,
          el('td', '', formatDate(r.closes_at)),
        );
        return row;
      }),
    );
  }

  function renderDashboard() {
    const { company, rounds, investments } = dashboard;
    if (!company) return renderNoListing();
    const round = rounds[0];   // the latest round

    document.getElementById('dash-title').textContent = company.name;
    document.getElementById('dash-status').replaceChildren(createStatus(round.display_status));

    const parts = [];
    if (round.status === 'under_review') parts.push(el('div', 'notice', t('dash.underReview')));
    if (round.status === 'rejected') parts.push(el('div', 'notice notice-error', t('dash.rejected')));

    const summary = el('div', 'summary-row');
    summary.append(
      summaryCard(moneyFull(round.raised), t('dash.raised')),
      summaryCard(moneyFull(round.funding_goal), t('dash.goal')),
      summaryCard(String(round.investor_count), t('dash.investors')),
      summaryCard(percent((round.raised / round.valuation) * 100, 2), t('dash.equitySold')),
    );
    if (round.display_status === 'raising' && round.closes_at) {
      const days = daysLeft(round);
      summary.append(summaryCard(formatDate(round.closes_at), days === 0 ? t('card.lastDay') : `${t('company.closes')} · ${t('card.daysLeft').replace('{n}', days)}`));
    }
    parts.push(summary, createShareBar({ ...round, status: round.display_status }));

    const links = el('p', 'dash-link');
    if (['raising', 'funded', 'closed'].includes(round.status)) {
      const view = el('a', '', t('dash.viewListing'));
      view.href = `company.html?id=${company.id}`;
      links.append(view);
    }
    // When the last round has ended, the business may apply for the next one
    if (!['under_review', 'raising'].includes(round.status) || round.display_status === 'closed') {
      const next = el('a', 'btn btn-primary', t('dash.nextRound'));
      next.href = 'listing-new.html';
      links.append(' ', next);
    }
    parts.push(links);

    // Chart: the biggest investors of this round (one bar per person)
    if (investments.length > 0) {
      const byInvestor = {};
      investments.forEach((inv) => {
        const name = `${inv.first_name} ${inv.last_name}`;
        byInvestor[name] = (byInvestor[name] || 0) + inv.amount;
      });
      const chartPanel = el('section', 'panel chart-panel');
      const chart = el('div', 'bar-chart');
      chartPanel.append(el('h2', '', t('dash.chartTitle')), chart);
      renderBarChart(chart, Object.entries(byInvestor)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6)
        .map(([name, amount]) => ({ label: name, value: amount, text: moneyShort(amount) })));
      parts.push(chartPanel);
    }

    const investorsSection = el('section');
    investorsSection.append(el('h2', '', t('dash.recentInvestors')), investorsTable(investments));
    const roundsSection = el('section');
    roundsSection.append(el('h2', '', t('company.history')), roundsTable(rounds));
    parts.push(roundsSection, investorsSection);

    box.replaceChildren(...parts);
  }

  async function loadDashboard() {
    try {
      dashboard = await api('/api/dashboard');
      renderDashboard();
      // While the round is waiting for an admin, check again every 20 seconds
      clearTimeout(refreshTimer);
      if (dashboard.company && dashboard.rounds[0].status === 'under_review') {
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
}


// =====================================================================
// Invest page — choose an amount, then go to the payment page
// =====================================================================

function initInvestPage() {
  let company = null;
  const form = document.getElementById('invest-form');
  const amountInput = document.getElementById('amount');
  const riskBox = document.getElementById('risk');
  const notice = document.getElementById('form-notice');

  function fillText() {
    const left = company.funding_goal - company.raised;
    document.getElementById('invest-title').textContent = t('invest.titleCompany').replace('{company}', company.name);
    document.getElementById('invest-lead').textContent = t('invest.lead')
      .replace('{valuation}', moneyFull(company.valuation));
    document.getElementById('amount-hint').textContent = t('invest.hint')
      .replace('{min}', moneyFull(company.min_investment))
      .replace('{left}', moneyFull(left));
    document.getElementById('escrow-note').textContent = t('invest.escrow')
      .replace('{date}', formatDate(company.closes_at))
      .replace('{goal}', moneyFull(company.funding_goal));
  }

  // Shows a message next to each wrong field. Returns true if all is fine.
  function validateInvestForm() {
    const amount = Number(amountInput.value);
    let amountError = '';
    if (amountInput.value.trim() === '') amountError = t('invest.errorEmpty');
    else if (!Number.isInteger(amount)) amountError = t('invest.errorWhole');
    else amountError = checkAmount(amount, company);

    document.getElementById('amount-error').textContent = amountError;
    amountInput.closest('.field').classList.toggle('is-invalid', amountError !== '');

    const riskError = riskBox.checked ? '' : t('invest.errorRisk');
    document.getElementById('risk-error').textContent = riskError;

    return amountError === '' && riskError === '';
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!validateInvestForm()) return;

    const button = document.getElementById('submit-btn');
    button.disabled = true;
    try {
      const data = await api('/api/investments', {
        method: 'POST',
        body: {
          round_id: company.round_id,
          amount: Number(amountInput.value),
          method: form.querySelector('input[name="method"]:checked').value,
        },
      });
      location.href = `payment.html?ref=${encodeURIComponent(data.reference)}`;
    } catch (err) {
      showNotice(notice, err.message, 'error');
      button.disabled = false;
    }
  });

  async function load() {
    if (!requireUser('investor')) return;

    const id = Number(getParam('id'));
    try {
      company = (await api(`/api/companies/${id}`)).company;
    } catch (err) {
      showNotice(notice, err.status === 404 ? t('company.notFound') : err.message, 'error');
      return;
    }
    if (company.status !== 'raising') {
      showNotice(notice, t('invest.closed'), 'error');
      return;
    }

    document.getElementById('back-link').href = `company.html?id=${company.id}`;
    fillText();
    amountInput.value = company.min_investment;
    setupCalculator({
      input: amountInput,
      share: document.getElementById('share'),
      text: document.getElementById('share-text'),
      error: document.getElementById('amount-error'),
    }, company);
    form.classList.remove('hidden');
  }

  document.addEventListener('languagechange', () => {
    if (company) fillText();
  });

  load();
}


// =====================================================================
// Payment page — the demo bank: confirm or cancel a payment
// =====================================================================

// =====================================================================
// 7. Payment page — the demo bank. "Pay" confirms the payment on the
//     server, which marks the investment as paid and issues a certificate.
// =====================================================================

function initPaymentPage() {
  let investment = null;   // the payment with its investment and company
  const ref = getParam('ref');
  const notice = document.getElementById('pay-notice');
  const payBtn = document.getElementById('pay-btn');
  const cancelBtn = document.getElementById('cancel-btn');

  function fillPayment() {
    document.getElementById('pay-company').textContent = investment.company_name;
    document.getElementById('pay-share').textContent = percent(investment.equity_pct, 4);
    document.getElementById('pay-ref').textContent = investment.reference;
    document.getElementById('pay-amount').textContent = moneyFull(investment.amount);
    payBtn.textContent = t('pay.pay').replace('{amount}', moneyFull(investment.amount));
  }

  function showDone(success, certificateNo, investmentId) {
    document.getElementById('pay-card').classList.add('hidden');
    document.getElementById('pay-done').classList.remove('hidden');
    document.getElementById('done-title').textContent = t(success ? 'pay.successTitle' : 'pay.failTitle');
    document.getElementById('done-text').textContent = success
      ? t('pay.successText').replace(/\{company\}/g, investment.company_name).replace('{cert}', certificateNo)
      : t('pay.failText');

    const actions = document.getElementById('done-actions');
    actions.replaceChildren();
    if (success) {
      const download = el('button', 'btn btn-primary', t('portfolio.download'));
      download.type = 'button';
      download.addEventListener('click', () => {
        downloadFile(`/api/investments/${investmentId}/certificate`, `ORTAQ-certificate-${certificateNo}.pdf`)
          .catch((err) => showNotice(notice, err.message, 'error'));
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
    payBtn.disabled = true;
    cancelBtn.disabled = true;
    try {
      const result = await api(`/api/payments/${encodeURIComponent(ref)}/confirm`, { method: 'POST', body: { success } });
      showDone(result.status === 'paid', result.certificate_no, result.investment_id);
    } catch (err) {
      showNotice(notice, err.message, 'error');
      payBtn.disabled = false;
      cancelBtn.disabled = false;
    }
  }

  async function load() {
    if (!requireUser('investor')) return;
    if (!ref) {   // opened without a payment reference: nothing to ask the server
      showNotice(notice, t('pay.noRef'), 'error');
      return;
    }
    try {
      investment = (await api(`/api/payments/${encodeURIComponent(ref)}`)).payment;
    } catch (err) {
      showNotice(notice, err.message, 'error');
      return;
    }
    if (investment.status !== 'pending') {
      showNotice(notice, t('pay.alreadyDone'), '');
      return;
    }
    fillPayment();
    document.getElementById('pay-card').classList.remove('hidden');
    payBtn.addEventListener('click', () => confirmPayment(true));
    cancelBtn.addEventListener('click', () => confirmPayment(false));
  }

  document.addEventListener('languagechange', () => {
    if (investment) fillPayment();
  });

  load();
}


// =====================================================================
// Profile page — edit personal details, password and (business) listing text
// =====================================================================

// =====================================================================
// 9. Profile page — opened by clicking your name in the header.
// Everyone edits their personal information and password; a business
// also edits the description of its listing.
// =====================================================================

function initProfilePage() {
  const user = requireUser();
  if (!user) return;
  const byId = (id) => document.getElementById(id);
  const meForm = byId('me-form');
  const companyForm = byId('company-form');
  const passwordForm = byId('password-form');

  // Sends a form to the server and shows field errors or a success message
  async function save(form, noticeBox, path, body, onDone) {
    clearFieldErrors(form);
    showNotice(noticeBox, '');
    try {
      const data = await api(path, { method: 'PUT', body });
      showNotice(noticeBox, t('profile.saved'), 'success');
      if (onDone) onDone(data);
    } catch (err) {
      showNotice(noticeBox, err.message, 'error');
      showServerFieldErrors(form, err.fields);
      focusFirstError(form);
    }
  }

  let myCompany = null;   // kept so fields not on this form (industry, founded) are sent back unchanged

  function fillMe(me) {
    byId('first-name').value = me.first_name;
    byId('last-name').value = me.last_name;
    byId('middle-name').value = me.middle_name || '';
    byId('city-id').value = me.city_id || '';
    byId('email').value = me.email;
    byId('phone').value = me.phone;
    byId('birth-date').value = me.birth_date ? me.birth_date.slice(0, 10) : '';
    byId('profile-role').textContent = t({ business: 'profile.roleBusiness', admin: 'profile.roleAdmin' }[me.role] || 'profile.roleInvestor');
  }

  function fillCompany(company) {
    myCompany = company;
    for (const key of ['name', 'employees', 'tagline', 'description']) {
      byId(key).value = company[key] || '';
    }
    byId('company-city').value = company.city_id;
  }

  meForm.addEventListener('submit', (event) => {
    event.preventDefault();
    clearFieldErrors(meForm);
    // The same checks as registration, before asking the server
    let ok = true;
    if (byId('first-name').value.trim().length < 2) { setFieldError(byId('first-name'), t('form.errorNameShort')); ok = false; }
    if (byId('last-name').value.trim().length < 2) { setFieldError(byId('last-name'), t('form.errorNameShort')); ok = false; }
    if (!PHONE_PATTERN.test(cleanPhone(byId('phone').value))) { setFieldError(byId('phone'), t('form.errorPhone')); ok = false; }
    if (byId('birth-date').value === '' || ageFrom(byId('birth-date').value) < 18) { setFieldError(byId('birth-date'), t('form.errorAge')); ok = false; }
    if (!ok) return focusFirstError(meForm);

    save(meForm, byId('me-notice'), '/api/auth/me', {
      first_name: byId('first-name').value.trim(),
      last_name: byId('last-name').value.trim(),
      middle_name: byId('middle-name').value.trim(),
      phone: cleanPhone(byId('phone').value),
      birth_date: byId('birth-date').value,
      city_id: byId('city-id').value || null,
    }, (data) => {
      saveSession(getToken(), data.user);   // the new name appears in the header
      renderAccount();
    });
  });

  companyForm.addEventListener('submit', (event) => {
    event.preventDefault();
    save(companyForm, byId('company-notice'), '/api/companies/mine', {
      name: byId('name').value.trim(),
      industry: myCompany.industry,
      founded_year: myCompany.founded_year,
      city_id: byId('company-city').value,
      employees: byId('employees').value || null,
      tagline: byId('tagline').value.trim(),
      description: byId('description').value.trim(),
    });
  });

  passwordForm.addEventListener('submit', (event) => {
    event.preventDefault();
    clearFieldErrors(passwordForm);
    if (byId('new-password').value.length < 8) {
      setFieldError(byId('new-password'), t('form.errorPassword'));
      return;
    }
    save(passwordForm, byId('password-notice'), '/api/auth/password', {
      current_password: byId('current-password').value,
      new_password: byId('new-password').value,
    }, () => passwordForm.reset());
  });

  // On phones the header has no room for "Log out", so it is here too
  byId('logout-btn').addEventListener('click', () => {
    clearSession();
    location.href = 'index.html';
  });

  async function load() {
    try {
      await Promise.all([fillCitySelect(byId('city-id'), 'form.cityNone'), fillCitySelect(byId('company-city'))]);
      fillMe((await api('/api/auth/me')).user);
      if (user.role === 'business') {
        const { company } = await api('/api/dashboard');
        if (company) {
          fillCompany(company);
          companyForm.classList.remove('hidden');
        }
      }
      byId('profile').classList.remove('hidden');
    } catch (err) {
      showNotice(byId('profile-notice'), err.message, 'error');
    }
  }

  load();
}
