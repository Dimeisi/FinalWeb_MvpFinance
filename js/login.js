// =====================================================================
// login.js — log in and go back to the page the visitor came from
// =====================================================================

const loginForm = document.getElementById('login-form');
const emailInput = document.getElementById('email');
const passwordInput = document.getElementById('password');

// Keep the "come back to" page when switching to registration
document.getElementById('register-link').href = `register.html${location.search}`;

function validateLoginForm() {
  clearFieldErrors(loginForm);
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

loginForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const notice = document.getElementById('login-notice');
  showNotice(notice, '');
  if (!validateLoginForm()) {
    focusFirstError(loginForm);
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
