// =====================================================================
// forms.js — small helpers for showing form errors next to fields.
// Each field looks like:
//   <div class="field"> <label/> <input id="email"/> <p class="field-error" id="email-error"></p> </div>
// =====================================================================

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

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_PATTERN = /^\+7\d{10}$/;   // +7 and 10 digits, spaces removed

// Where to go after logging in: the page the visitor came from, if it is one of ours
function nextPage(fallback) {
  const next = getParam('next');
  return next && /^[a-z-]+\.html(\?[\w=&%-]*)?$/.test(next) ? next : fallback;
}
