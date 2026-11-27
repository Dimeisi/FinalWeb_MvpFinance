// =====================================================================
// register.js — R4 · The form works
// Checked by JavaScript on submit: the page does not reload
// (preventDefault), each wrong field gets a message next to it, and
// when everything is correct a success message appears, the form is
// cleared, and the visitor is logged in.
// Topic check: the person must be 18 or older.
// =====================================================================

const registerForm = document.getElementById('register-form');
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
const roleRadio = registerForm.querySelector(`input[name="role"][value="${startRole === 'business' ? 'business' : 'investor'}"]`);
roleRadio.checked = true;
document.getElementById('login-link').href = `login.html${location.search}`;

// Remove spaces, brackets and dashes: "+7 (701) 234-56-78" → "+77012345678"
function cleanPhone(value) {
  return value.replace(/[\s()-]/g, '');
}

// Returns true when every field is correct
function validateRegisterForm() {
  clearFieldErrors(registerForm);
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

registerForm.addEventListener('submit', async (event) => {
  event.preventDefault();   // stop the browser from reloading the page
  const notice = document.getElementById('register-notice');
  showNotice(notice, '');

  if (!validateRegisterForm()) {
    focusFirstError(registerForm);
    return;
  }

  const role = registerForm.querySelector('input[name="role"]:checked').value;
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
    registerForm.reset();
    showNotice(notice, t('register.success'), 'success');
    // Give the visitor a moment to read the message, then continue
    const home = role === 'business' ? 'listing-new.html' : 'marketplace.html';
    setTimeout(() => { location.href = nextPage(home); }, 1500);
  } catch (err) {
    showNotice(notice, err.message, 'error');
    showServerFieldErrors(registerForm, err.fields);
    button.disabled = false;
  }
});
