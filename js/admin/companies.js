// =====================================================================
// admin/companies.js — owner: Anushervon
// The admin "Companies" page:
//   1. Add a company  → POST   /api/admin/companies   (201 or 400)
//   2. The list       → GET    /api/admin/companies   (search, industry, pages)
//   3. Delete button  → DELETE /api/admin/companies/:id (204, 404 or 409)
// Queries: companies_list, companies_count (database/queries/admin_queries.sql)
// =====================================================================

const COMPANIES_PAGE = 25;

function initCompanies() {
  let offset = 0;
  let searchTimer = null;
  const search = document.getElementById('search');
  const industry = document.getElementById('industry');
  const form = document.getElementById('add-form');
  const addNotice = document.getElementById('add-notice');
  const listNotice = document.getElementById('list-notice');
  const field = (id) => document.getElementById(id);

  // Industries for the filter and the form, cities for the form
  async function fillLists() {
    const { industries, cities } = await api('/api/lookups');
    for (const i of industries) {
      const option = el('option', '', i.name_en);
      option.value = i.code;
      industry.append(option);
      const formOption = el('option', '', i.name_en);
      formOption.value = i.code;
      field('add-industry').append(formOption);
    }
    for (const c of cities) {
      const option = el('option', '', c.name_en);
      option.value = c.id;
      field('city-id').append(option);
    }
  }

  // ---------------------------------------------------------------------
  // 1. Add a company
  // ---------------------------------------------------------------------

  // The same rules as the server (lib/validate.js), so most mistakes are
  // shown before anything is sent. Returns true when the form is fine.
  function checkForm() {
    clearFieldErrors(form);
    const value = (id) => field(id).value.trim();
    const number = (id) => Number(field(id).value);
    const errors = [];   // [input id, message]

    if (value('founder-first-name').length < 2) errors.push(['founder-first-name', 'Enter the first name.']);
    if (value('founder-last-name').length < 2) errors.push(['founder-last-name', 'Enter the last name.']);
    if (!EMAIL_PATTERN.test(value('founder-email'))) errors.push(['founder-email', 'Enter an email like name@mail.kz.']);
    if (!/^\+77\d{9}$/.test(cleanPhone(value('founder-phone')))) errors.push(['founder-phone', 'Enter a number like +7 701 234 56 78.']);
    if (!value('founder-birth-date') || ageFrom(value('founder-birth-date')) < 18) errors.push(['founder-birth-date', 'The founder must be at least 18.']);
    if (value('name').length < 2) errors.push(['name', 'Enter the company name.']);
    if (!value('add-industry')) errors.push(['add-industry', 'Choose an industry.']);
    if (!value('city-id')) errors.push(['city-id', 'Choose a city.']);
    const tagline = value('tagline').length;
    if (tagline < 10 || tagline > 80) errors.push(['tagline', 'Write 10–80 characters.']);
    if (value('description').length < 50) errors.push(['description', 'Write at least 50 characters.']);
    if (!value('stage')) errors.push(['stage', 'Choose a stage.']);
    if (!(number('funding-goal') >= 1000000)) errors.push(['funding-goal', 'The goal must be at least ₸1,000,000.']);
    const share = (number('funding-goal') / number('valuation')) * 100;
    if (!(number('valuation') > number('funding-goal'))) errors.push(['valuation', 'Valuation must be higher than the goal.']);
    else if (share < 1 || share > 49) errors.push(['valuation', 'The company may sell 1% to 49% of itself.']);
    if (!(number('min-investment') >= 1000) || number('min-investment') > number('funding-goal')) {
      errors.push(['min-investment', 'Between ₸1,000 and the goal.']);
    }
    if (value('use-of-funds').length < 20) errors.push(['use-of-funds', 'Write at least 20 characters.']);

    for (const [id, message] of errors) setFieldError(field(id), message);
    focusFirstError(form);
    return errors.length === 0;
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    showNotice(addNotice, '');
    if (!checkForm()) {
      showNotice(addNotice, 'Check the marked fields.', 'error');
      return;
    }

    // The form's fields, named as the server expects them (name="…")
    const data = Object.fromEntries(new FormData(form));
    data.founder_phone = cleanPhone(data.founder_phone);

    const button = field('add-btn');
    button.disabled = true;
    try {
      // api() (anushervon.js) sends it with fetch, method POST, the header
      // Content-Type: application/json and JSON.stringify
      const { company } = await api('/api/admin/companies', { method: 'POST', body: data });
      form.reset();
      showNotice(addNotice, `“${company.name}” was added and is now on the marketplace.`, 'success');
      offset = 0;
      load();
    } catch (error) {
      // The server's own message, and its message under each wrong field
      if (error.fields) {
        const fields = { ...error.fields };
        if (fields.industry) { fields.add_industry = fields.industry; delete fields.industry; }
        showServerFieldErrors(form, fields);
        focusFirstError(form);
      }
      showNotice(addNotice, error.message, 'error');
    } finally {
      button.disabled = false;
    }
  });

  // ---------------------------------------------------------------------
  // 3. Delete — the first click asks "Sure?", the second click deletes
  // ---------------------------------------------------------------------
  function deleteButton(company) {
    const button = el('button', 'btn btn-outline btn-delete', 'Delete');
    button.type = 'button';
    let timer = null;

    button.addEventListener('click', async () => {
      if (button.dataset.confirm !== 'yes') {
        button.dataset.confirm = 'yes';
        button.textContent = 'Sure? Delete';
        // Back to normal if the second click does not come within 4 seconds
        timer = setTimeout(() => {
          button.dataset.confirm = '';
          button.textContent = 'Delete';
        }, 4000);
        return;
      }
      clearTimeout(timer);
      button.disabled = true;
      try {
        await api(`/api/admin/companies/${company.id}`, { method: 'DELETE' });
        showNotice(listNotice, `“${company.name}” was deleted.`, 'success');
        load();
      } catch (error) {
        // e.g. 409: "This company has investments and cannot be deleted."
        showNotice(listNotice, `${company.name}: ${error.message}`, 'error');
        button.disabled = false;
        button.dataset.confirm = '';
        button.textContent = 'Delete';
      }
    });
    return button;
  }

  // ---------------------------------------------------------------------
  // 2. The list
  // ---------------------------------------------------------------------
  async function load() {
    const params = new URLSearchParams({ industry: industry.value, q: search.value.trim(), limit: COMPANIES_PAGE, offset });
    let result;
    try {
      result = await api(`/api/admin/companies?${params}`);
    } catch (error) {
      showNotice(document.getElementById('companies-table'), error.message, 'error');
      return;
    }
    const { companies, total } = result;
    document.getElementById('companies-table').replaceChildren(buildTable([
      { label: 'Company', value: (c) => {
        // Link to the public page (it exists once the company has a public round)
        const box = document.createElement('div');
        const link = el('a', '', c.name);
        link.href = `../company.html?id=${c.id}`;
        box.append(link, el('span', 'sub', c.industry));
        return box;
      } },
      { label: 'City', value: (c) => twoLines(c.city, c.region) },
      { label: 'Owner', value: (c) => c.owner },
      { label: 'Rounds', cls: 'num', value: (c) => count(c.rounds) },
      { label: 'Latest round', value: (c) => pill(c.latest_status) },
      { label: 'Investors', cls: 'num', value: (c) => count(c.investors) },
      { label: 'Raised (all rounds)', cls: 'num', value: (c) => tenge(c.total_raised) },
      { label: 'ORTAQ fees', cls: 'num', value: (c) => tenge(c.fees) },
      { label: '', value: (c) => deleteButton(c) },
    ], companies, null, 'No companies match.'));
    renderPager(document.getElementById('companies-pager'), { total, offset, limit: COMPANIES_PAGE, onChange: (o) => { offset = o; load(); } });
  }

  search.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => { offset = 0; load(); }, 300);
  });
  industry.addEventListener('change', () => { offset = 0; load(); });
  fillLists().catch((error) => showNotice(addNotice, error.message, 'error'));
  load();
}

if (IS_ADMIN) document.addEventListener('DOMContentLoaded', initCompanies);
