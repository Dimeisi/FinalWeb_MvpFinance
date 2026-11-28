// =====================================================================
// darkhan.js — owner: Darkhan
//
// Graded features:
//   R4        · Form validation on register.html: the page does not
//               reload, each wrong field gets its own message, a success
//               message appears and the form is cleared. Topic check:
//               the person must be 18 or older.
//   Accordion · FAQ on about.html and business.html
//
// Also:
//   1. Form helpers (shared by every form)
//   2. Login page
//   3. Registration page (R4)
//   4. New listing page (business creates its listing)
//   5. Business dashboard
//   6. FAQ accordion
//   7. Start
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
  input.setAttribute('aria-invalid', String(message !== ''));
}

function clearFieldErrors(form) {
  form.querySelectorAll('.field-error').forEach((box) => { box.textContent = ''; });
  form.querySelectorAll('.field').forEach((field) => field.classList.remove('is-invalid'));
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
// 2. Login page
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
      const home = data.user.role === 'business' ? 'dashboard.html' : 'marketplace.html';
      location.href = nextPage(home);
    } catch (err) {
      showNotice(notice, err.message, 'error');
      button.disabled = false;
    }
  });
}


// =====================================================================
// 3. Registration page — R4
// =====================================================================

function initRegisterPage() {
  const form = document.getElementById('register-form');
  const notice = document.getElementById('register-notice');
  const inputs = {
    fullName: document.getElementById('full-name'),
    email: document.getElementById('email'),
    phone: document.getElementById('phone'),
    birthDate: document.getElementById('birth-date'),
    password: document.getElementById('password'),
    passwordRepeat: document.getElementById('password-repeat'),
    terms: document.getElementById('terms'),
  };

  // Preselect the role from the address (register.html?role=business) or the current side
  const startRole = getParam('role') || getSide();
  const roleValue = startRole === 'business' ? 'business' : 'investor';
  form.querySelector(`input[name="role"][value="${roleValue}"]`).checked = true;
  document.getElementById('login-link').href = `login.html${location.search}`;

  // Returns true when every field is correct
  function validateRegisterForm() {
    clearFieldErrors(form);
    let ok = true;
    const fail = (input, key) => { setFieldError(input, t(key)); ok = false; };

    // Required fields: spaces only count as empty, so trim() first
    if (inputs.fullName.value.trim() === '') fail(inputs.fullName, 'form.errorNameEmpty');
    else if (inputs.fullName.value.trim().length < 2) fail(inputs.fullName, 'form.errorNameShort');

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

    const role = form.querySelector('input[name="role"]:checked').value;
    const button = document.getElementById('register-btn');
    button.disabled = true;
    try {
      const data = await api('/api/auth/register', {
        method: 'POST',
        body: {
          role,
          full_name: inputs.fullName.value.trim(),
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
// 4. New listing page — a business creates its listing.
// Checks every field, and shows the equity offered live while the goal
// and valuation are typed (goal ÷ valuation × 100).
// Topic check: equity offered must be between 1% and 49%.
// =====================================================================

function initListingPage() {
  const form = document.getElementById('listing-form');
  const field = (id) => document.getElementById(id);
  const goalInput = field('funding-goal');
  const valuationInput = field('valuation');
  const taglineInput = field('tagline');
  const notice = field('listing-notice');

  function fillIndustryOptions() {
    const select = field('industry');
    const current = select.value;
    const placeholder = el('option', '', t('listing.choose'));
    placeholder.value = '';
    select.replaceChildren(placeholder);
    for (const industry of INDUSTRIES) {
      const option = el('option', '', t(`industry.${industry}`));
      option.value = industry;
      select.append(option);
    }
    select.value = current;
  }

  // Live preview of the share the business gives away
  function updateEquityPreview() {
    const goal = Number(goalInput.value);
    const valuation = Number(valuationInput.value);
    const preview = field('equity-preview');
    if (goal > 0 && valuation > 0) {
      const equity = (goal / valuation) * 100;
      preview.textContent = t('listing.equityPreview')
        .replace('{equity}', percent(equity, 2))
        .replace('{goal}', moneyFull(goal));
    } else {
      preview.textContent = t('listing.equityEmpty');
    }
  }

  function updateTaglineCount() {
    field('tagline-count').textContent = `${taglineInput.value.length} / 80`;
  }

  function validateListingForm() {
    clearFieldErrors(form);
    let ok = true;
    const fail = (input, message) => { setFieldError(input, message); ok = false; };
    const text = (id) => field(id).value.trim();

    if (text('name') === '') fail(field('name'), t('listing.errorName'));
    if (field('industry').value === '') fail(field('industry'), t('listing.errorIndustry'));
    if (text('city') === '') fail(field('city'), t('listing.errorCity'));
    if (field('stage').value === '') fail(field('stage'), t('listing.errorStage'));

    const founded = Number(field('founded').value);
    if (field('founded').value !== '' && (founded < 1990 || founded > new Date().getFullYear())) {
      fail(field('founded'), t('listing.errorFounded').replace('{year}', new Date().getFullYear()));
    }
    if (text('tagline').length < 10) fail(taglineInput, t('listing.errorTagline'));
    if (text('description').length < 50) fail(field('description'), t('listing.errorDescription'));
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
      await api('/api/companies', {
        method: 'POST',
        body: {
          name: field('name').value.trim(),
          industry: field('industry').value,
          city: field('city').value.trim(),
          stage: field('stage').value,
          founded: field('founded').value || null,
          tagline: taglineInput.value.trim(),
          description: field('description').value.trim(),
          use_of_funds: field('use-of-funds').value.trim(),
          funding_goal: Number(goalInput.value),
          valuation: Number(valuationInput.value),
          min_investment: Number(field('min-investment').value),
        },
      });
      form.reset();
      showNotice(notice, t('listing.success'), 'success');
      setTimeout(() => { location.href = 'dashboard.html'; }, 1500);
    } catch (err) {
      showNotice(notice, err.message, 'error');
      showServerFieldErrors(form, err.fields);
      button.disabled = false;
    }
  });

  async function load() {
    if (!requireUser('business')) return;

    // One listing per account: if there is one already, go to the dashboard instead
    try {
      const data = await api('/api/dashboard');
      if (data.company) {
        showNotice(notice, t('listing.exists'), '');
        const link = el('a', 'btn btn-primary', t('nav.dashboard'));
        link.href = 'dashboard.html';
        notice.append(link);
        return;
      }
    } catch (err) {
      showNotice(notice, err.message, 'error');
      return;
    }

    fillIndustryOptions();
    updateEquityPreview();
    updateTaglineCount();
    form.classList.remove('hidden');
  }

  goalInput.addEventListener('input', updateEquityPreview);
  valuationInput.addEventListener('input', updateEquityPreview);
  taglineInput.addEventListener('input', updateTaglineCount);
  document.addEventListener('languagechange', () => {
    fillIndustryOptions();
    updateEquityPreview();
  });

  load();
}


// =====================================================================
// 5. Dashboard — the business sees its listing, progress and investors
// =====================================================================

function initDashboardPage() {
  let dashboard = null;
  let refreshTimer = null;
  const box = document.getElementById('dashboard');
  const notice = document.getElementById('dash-notice');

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

    const headRow = document.createElement('tr');
    const columns = [['dash.colInvestor', ''], ['portfolio.colAmount', 'num'], ['portfolio.colShare', 'num'], ['portfolio.colDate', '']];
    for (const [key, cls] of columns) {
      const th = el('th', cls, t(key));
      th.scope = 'col';
      headRow.append(th);
    }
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
    const table = document.createElement('table');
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
    if (company.status === 'under_review') parts.push(el('div', 'notice', t('dash.underReview')));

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
}


// =====================================================================
// 6. Accordion (FAQ) — clicking a question shows its answer and hides
//    the others.
// =====================================================================

function setupFaq() {
  const faqItems = document.querySelectorAll('.faq-item');

  function openFaqItem(itemToOpen) {
    faqItems.forEach((item) => {
      // Open the clicked one (or close it if it was already open); close all others
      const open = item === itemToOpen && !item.classList.contains('open');
      item.classList.toggle('open', open);
      item.querySelector('.faq-question').setAttribute('aria-expanded', String(open));
    });
  }

  faqItems.forEach((item) => {
    item.querySelector('.faq-question').addEventListener('click', () => openFaqItem(item));
  });
}


// =====================================================================
// 7. Start
// =====================================================================

document.addEventListener('DOMContentLoaded', () => {
  const page = currentPage();
  if (page === 'login.html') initLoginPage();
  if (page === 'register.html') initRegisterPage();
  if (page === 'listing-new.html') initListingPage();
  if (page === 'dashboard.html') initDashboardPage();
  setupFaq();   // does nothing on pages without FAQ items
});
