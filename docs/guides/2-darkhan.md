# Darkhan's guide: your code in ORTAQ

This guide explains **your part** of the project: what each piece does, how it works step by step, and how to show it at the defense. For the whole project (how the browser, server and database work together), read Anushervon's guide: [`1-anushervon-whole-project.md`](1-anushervon-whole-project.md), sections 1 to 6.

**Your files:**

| Part | Files |
|---|---|
| Website JavaScript | `js/darkhan.js` |
| Server | `server/routes/auth.js`, `server/routes/investments.js`, `server/lib/validate.js` (and `server/certificate/certificate.js`, which your route uses) |
| Admin panel | `js/admin/users.js` (the **Registrations** page) |
| HTML pages | `register.html`, `login.html`, `listing-new.html`, `dashboard.html`, `invest.html`, `payment.html`, `profile.html`, `admin/users.html` |
| CSS (in the shared file `css/styles.css`) | section **9** Notices, **11** Forms, **13** Demo payment, and in section 16 the `.profile-grid`, `.listing-*` and `.method-picker` rules |

**Your graded features (Midterm 2 / final):**
- **R4: registration form.** It is checked in the browser with no page reload, with a message under each wrong field, then sent to the server with `fetch` (POST + JSON), and the page shows the server's answer.
- **The equity calculator.** While you type an amount, it shows live (with the `input` event) what share of the company you get.
- **The assignment route `POST /api/auth/register`**, "the form that saves what a visitor sends", and the admin page that lists those registrations (`GET /api/admin/users`).

---

## 1. Where your code sits

```
register.html ──► initRegisterPage() ──► api('/api/auth/register') ──► routes/auth.js ──► INSERT INTO users
                     (darkhan.js)          (anushervon.js: fetch)        validateRegistration()   (database)
                                                                          (lib/validate.js)
```

Every page loads the same five scripts in this order: `translations.js → anushervon.js → darkhan.js → sabina.js → assem.js`. Your file only **defines** functions. `assem.js` starts the page: it reads `<body data-page="register">` and calls your `initRegisterPage()`.

**Shared functions you use** (written by others):

| Function | From | What it does for you |
|---|---|---|
| `api(path, { method, body })` | anushervon.js | sends the request with `fetch`, adds the login token, turns errors into `ApiError` with `.message`, `.status`, `.fields` |
| `el(tag, class, text)` | anushervon.js | creates an element with safe `textContent` |
| `showNotice(box, message, type)` | anushervon.js | the green / red message above a form |
| `getParam('id')`, `requireUser('investor')`, `saveSession`, `clearSession`, `getToken` | anushervon.js | address parameters, "you must log in", the login session |
| `fillCitySelect(select)`, `INDUSTRIES` | anushervon.js | fills the city list from the database |
| `moneyFull`, `percent`, `formatDate`, `createStatus`, `createShareBar`, `createFact`, `summaryCard`, `stackOnPhones`, `renderCompanyCard`, `daysLeft` | anushervon.js | formatting and ready-made parts |
| `renderBarChart(box, rows)` | sabina.js | the bar chart on your dashboard |
| `t('key')` | translations.js | the text in English or Russian |

Other people use **your** functions too:
- `setupCalculator` and `checkAmount`: the company page (Anushervon);
- `setFieldError`, `clearFieldErrors`, `showServerFieldErrors`, `focusFirstError`, `cleanPhone`, `ageFrom`, `EMAIL_PATTERN`: the admin "Add a company" form (Anushervon).

---

## 2. `js/darkhan.js`, section by section

### 2.1 Form helpers (section 1)

Every field in your HTML has the same shape:

```html
<div class="field">
  <label for="email">Email</label>
  <input id="email" type="email">
  <p class="field-error" id="email-error"></p>      ← the message goes here
</div>
```

| Function | What it does |
|---|---|
| `setFieldError(input, message)` | Writes the message into `#<id>-error` and adds the class `is-invalid` to the `.field` (red border, from CSS section 11). For screen readers: `aria-invalid="true"`, and it adds the error's id to `aria-describedby`, so the reason is read aloud. With `message = ''`, it clears everything. |
| `clearFieldErrors(form)` | removes every message and red border in a form |
| `showServerFieldErrors(form, fields)` | The server sends `{ first_name: '…' }` (snake_case); the inputs have ids like `first-name` (kebab-case). It replaces `_` with `-`, finds the input and shows the message. |
| `focusFirstError(form)` | puts the cursor in the first wrong field |
| `ageFrom(date)` | whole years until today (subtracts 1 if this year's birthday hasn't come yet) |
| `nextPage(fallback)` | After login, go back to `?next=…`, but **only if it looks like one of our pages** (`something.html`). Otherwise a bad link could send the user to another website. |
| `cleanPhone(value)` | `"+7 (701) 234-56-78"` → `"+77012345678"` |

`EMAIL_PATTERN` = something `@` something `.` at least 2 letters. `PHONE_PATTERN` = `+7` and 10 digits. (The server is a little stricter: `+77` and 9 digits, i.e. a Kazakh mobile.)

### 2.2 The equity calculator (section 2)

```
share of the company (%) = amount ÷ valuation × 100
₸1,000,000 into a company valued at ₸500,000,000 → 0.2%
```

- `equityShare(amount, valuation)`: the formula above.
- `checkAmount(amount, company)`: the round's rules. Returns an error message or `''`.
  - Below the minimum → "too low", **except** when the amount is exactly what is left (the last investor may take the remainder).
  - More than what is left (`funding_goal − raised`) → "too high".
  - The database checks the same rules again (trigger T1), so they hold even if someone skips the browser.
- `setupCalculator({ input, share, text, error }, company)`:
  - `update()` reads the amount, writes the share (`percent(share, 4)`) and a sentence ("₸50,000 buys you … of Bilim Lab").
  - If `checkAmount` returns an error: it shows it, the field turns red, and the result box goes grey (`is-off`) with "—".
  - `input.addEventListener('input', update)`: **the `input` event fires on every key**, which makes it live. `change` would wait until you leave the field.
  - It also listens for `languagechange` and calls `update()` once at the start.

It is used on `company.html` (set up by Anushervon's `initCompanyPage`) and `invest.html` (your `initInvestPage`).

### 2.3 Registration (R4): `initRegisterPage()`

**Two steps on one page** (no reload):
1. **Step 1:** choose *Investor* or *Business* (radio buttons). "Next" with nothing chosen → "Choose a role". Otherwise `showStep(2)` hides step 1, shows step 2 and puts the cursor in "First name".
2. **Step 2:** the details form. "Back" returns to step 1.

`register.html?role=investor` (from the "Start investing" buttons) skips step 1. The city list is filled from the database (`fillCitySelect`); the city is optional.

**`validateRegisterForm()`: every check, with its message**

| Field | Check |
|---|---|
| First / last name | not empty (spaces don't count: `trim()`); at least 2 letters |
| Middle name | optional, but not 1 letter |
| Email | not empty; matches `EMAIL_PATTERN` |
| Phone | not empty; `+7` + 10 digits after `cleanPhone` |
| Date of birth | not empty; not in the future; **18 or older** (`ageFrom`) |
| Password | at least 8 characters |
| Repeat password | the same as the password |
| Terms | the tick box must be ticked |

**On submit:**
```js
form.addEventListener('submit', async (event) => {
  event.preventDefault();               // 1. stop the browser from reloading the page
  if (!validateRegisterForm()) {        // 2. browser checks
    focusFirstError(form); return;
  }
  button.disabled = true;               // 3. no double click
  try {
    const data = await api('/api/auth/register', { method: 'POST', body: { role, first_name, … } });  // 4. fetch, POST, JSON
    saveSession(data.token, data.user); // 5. logged in at once
    showNotice(notice, t('register.success'), 'success');
    setTimeout(() => { location.href = nextPage(home); }, 1500);   // 6. continue after 1.5 s
  } catch (err) {
    showNotice(notice, err.message, 'error');      // 7. the server's message
    showServerFieldErrors(form, err.fields);       //    and a message under each field
    button.disabled = false;
  }
});
```
After signing up: a business goes to `listing-new.html`, an investor to `marketplace.html` (or back to the page they came from).

### 2.4 Log in: `initLoginPage()`

The browser checks email and password are filled in, then sends `POST /api/auth/login`. On success: `saveSession`, then go to the right home page: business → `dashboard.html`, admin → `admin/index.html`, investor → `marketplace.html`, or `?next=`. On error: the server's message ("Wrong email or password.").

### 2.5 New listing: `initListingPage()`

A business applies for a funding round. There are three situations:

| Situation | What the page shows |
|---|---|
| No company yet | company details **and** round 1 → `POST /api/companies` |
| Company exists, last round **ended** | "My listing" overview + a form for **only the next round's terms** → `POST /api/companies/mine/rounds` |
| A round is still raising or under review | only the overview: one open round at a time |

- `updateEquityPreview()`: live "You offer X% of the company for ₸goal" while typing the goal and valuation.
- `updateTaglineCount()`: "34 / 80".
- `validateListingForm()`: name, industry, city, founded year (1990 → this year), employees (1–100,000), tagline ≥ 10, description ≥ 50, stage, use of funds ≥ 20, goal ≥ ₸1,000,000, valuation > goal, **equity 1–49%**, minimum between ₸1,000 and the goal.
- `showOverview(company, rounds)`: the company card **as investors see it** (Anushervon's `renderCompanyCard`), the latest round's facts, "what happens next", and buttons (public page, edit text, dashboard).
- After sending: a green message, then the dashboard after 1.5 s. A round waits for an admin (`under_review`) until Asem's admin page approves it.

### 2.6 The business dashboard: `initDashboardPage()`

`GET /api/dashboard` → `{ company, rounds (newest first), investments (of the latest round) }`.

- No company → `renderNoListing()`: the 4 steps and a "Raise money" button.
- Otherwise `renderDashboard()` shows:
  - the company name and the round's status;
  - a notice if it is under review or rejected;
  - 4 number tiles: raised, goal, investors, equity sold, plus the closing date if it is raising;
  - the green progress bar;
  - links to the public page and "Start the next round" (only when the last round ended);
  - **a bar chart of the 6 biggest investors** (Sabina's `renderBarChart`), adding up each person's investments;
  - the funding history table;
  - the investors table: the first 20, then a "Show all N" button.
- **Auto refresh:** while the round is `under_review`, `loadDashboard` checks again **every 20 seconds** (`setTimeout`), so the page changes by itself when an admin approves it.
- Tables get `stackOnPhones`, so they become cards on a phone.

### 2.7 Invest: `initInvestPage()`

1. Investors only (`requireUser('investor')`). It loads the company from `?id=`, and shows an error if the round isn't raising.
2. `fillText()`: "Invest in Bilim Lab", the valuation, "Minimum ₸25,000, ₸X left", and the escrow note (the money is held until the round closes and comes back if the goal is missed).
3. The amount starts at the minimum, and **the calculator** is connected (`setupCalculator`).
4. `validateInvestForm()`: the amount must be filled in, whole tenge, and pass `checkAmount`; the risk box must be ticked.
5. Submit → `POST /api/investments { round_id, amount, method }` (method = Kaspi, card or bank transfer) → the server returns a payment reference → go to `payment.html?ref=…`.

### 2.8 The demo bank: `initPaymentPage()`

1. `GET /api/payments/:ref` → company, share, reference, amount. If it is not `pending` anymore: "This payment is already finished."
2. Two buttons: **Pay ₸X** → `confirmPayment(true)`; **Cancel** → `confirmPayment(false)`.
3. `POST /api/payments/:ref/confirm { success }`:
   - success → "Payment received" + **Download certificate** (Anushervon's `downloadFile`) + "Go to portfolio";
   - cancel → "Payment cancelled" + back to the company.

The buttons are disabled while waiting, so you can't pay twice.

### 2.9 Profile: `initProfilePage()`

Three forms on one page, all sent with `PUT` through one helper, `save(form, noticeBox, path, body, onDone)`:

| Form | Route | Notes |
|---|---|---|
| Personal details | `PUT /api/auth/me` | the same checks as registration. After saving, `saveSession` + `renderAccount()`, so the new name appears in the header at once. Email and role cannot change |
| Company text (business only) | `PUT /api/companies/mine` | name, city, employees, tagline, description. Industry and founded year are sent back unchanged (`myCompany`) |
| Password | `PUT /api/auth/password` | the current password + a new one of at least 8 characters |

There is also a **Log out** button, because on phones the header has no room for it.

---

## 3. Your server code

### 3.1 `server/routes/auth.js`

| Route | What it does | Answers |
|---|---|---|
| `POST /api/auth/register` | `validateRegistration(req.body)` → errors → **400** `{ error, fields }`. Otherwise `bcrypt.hash(password, 10)` and `INSERT INTO users … RETURNING` the safe fields → **201** `{ token, user }` | 201 / 400 / 409 |
| `POST /api/auth/login` | finds the user by email; `bcrypt.compare`. **The same message whether the email or the password is wrong**, so nobody can test which emails exist. Deactivated account → 403 | 200 / 401 / 403 |
| `GET /api/auth/me` | your own details (needs a token) | 200 / 401 |
| `PUT /api/auth/me` | change name, phone, birth date, city (`validatePerson`) | 200 / 400 |
| `PUT /api/auth/password` | checks the current password, new one ≥ 8 | 200 / 400 |

Important details:
- **The password is never stored**, only a bcrypt hash. `PUBLIC_USER` lists the columns that are safe to send to the browser (never `password_hash`).
- **Duplicate email or phone:** the route doesn't check first. The database refuses with the UNIQUE constraint `users_email_unique` or `users_phone_unique`, and `lib/db-errors.js` turns that into **409** with `fields: { email: 'An account with this email already exists.' }`. That message appears under the email field on your form (`showServerFieldErrors`).
- The token comes from `createToken(user)` in `middleware/auth.js`: it contains `{ id, role }` and is valid for 7 days.

### 3.2 `server/lib/validate.js`: the server checks

The browser checks are for speed; **anyone can skip the browser** (with Postman, curl, or by changing the JS), so the server checks again. The database checks a third time.

| Function | Used for | Checks |
|---|---|---|
| `validatePerson(body)` | register, profile, admin founder | names ≥ 2, middle name empty or ≥ 2, phone `+77` + 9 digits, a **real** date and age 18–100, city a whole number |
| `validateRegistration(body)` | register | `validatePerson` + role is investor or business (never admin!) + email + password ≥ 8 |
| `validateCompany(body)` | listing, profile, admin | name, industry, city, tagline 10–80, description ≥ 50, founded year, employees |
| `validateRound(body)` | listing, admin | stage, use of funds ≥ 20, goal ≥ ₸1,000,000, valuation > goal, equity 1–49%, minimum ₸1,000–goal, duration 30/45/60/90 days |
| `hasErrors(errors)`, `toId(value)` | everywhere | "is anything wrong?", and "is this a positive whole number id?" |

Each returns `{ data, errors }`. `data` is cleaned (trimmed, numbers converted); `errors` has one message per field name. `ageFrom` on the server also catches impossible dates: `new Date('1990-02-31')` would quietly become 3 March, so it checks that the date didn't change.

### 3.3 `server/routes/investments.js`: money

| Route | What it does |
|---|---|
| `POST /api/investments` | `{ round_id, amount, method }`. **One transaction:** `INSERT investments` + `INSERT payments` (status pending). Trigger **T1** checks the round is raising and the amount fits → **201** `{ reference }` |
| `GET /api/payments/:reference` | the payment page's details, **only your own** (`i.investor_id = $2`) |
| `POST /api/payments/:reference/confirm` | `success: false` → the payment is `failed`. `success: true` → `UPDATE payments SET status = 'success'`, which fires triggers **T2** (room left?), **T3** (goal reached → round `funded`) and **T4** (issue the certificate). If T2 refuses (the round filled up meanwhile), the payment becomes `failed` and the user gets the trigger's message → 400 |
| `POST /api/investments/:id/retry` | a new payment attempt after a failed one (or the pending one that already exists) |
| `GET /api/investments` | the investor's portfolio. The status (paid / pending / failed) is **worked out from the payments** with `CASE`; the round's status shows "returned" money |
| `GET /api/investments/:id/certificate` | the PDF. 404 if it's not yours; **409** if the round missed its goal (the money was returned, so there are no shares). Otherwise `Content-Type: application/pdf` and `writeCertificate(data, res)` |

`certificate/certificate.js` draws an A4 landscape PDF with **pdfkit**: frame, title, investor name, company, amount, share, certificate number, date, the watermark "DEMO — NOT A LEGAL DOCUMENT" and a note that it does not prove real ownership. It uses the IBM Plex Sans fonts in `certificate/fonts/`.

### 3.4 Why the triggers matter for your routes

Your routes are short because **the database enforces the money rules itself**:

| Trigger | Protects |
|---|---|
| T1, before an investment is saved | round must be raising, inside its dates; amount ≥ minimum (or exactly the rest) and ≤ what is left |
| T2, before a payment becomes success | the round cannot be overfunded (two people paying the last ₸100,000 at the same moment) |
| T3, after a successful payment | marks the round `funded` when the goal is reached |
| T4, after a successful payment | creates the certificate row (with its number) |

A trigger refuses with `RAISE EXCEPTION 'message'` (code `P0001`). `lib/db-errors.js` sends that message to the user as 400.

---

## 4. Your admin page: Registrations (`js/admin/users.js`)

This is the second half of the assignment route: "show what visitors sent with the form".

- **Tabs by role:** Everyone, Investors, Business owners, Admins (`ROLE_TABS`).
- **Search** by name or email (waits 300 ms after typing), and **sort**: newest, most invested, name.
- `GET /api/admin/users?role=&q=&sort=&limit=25&offset=` → `{ users, total }`, newest first, 25 per page with the shared pager.
- **Click a row** (or press Enter) → a drawer slides in from the right with `GET /api/admin/users/:id`: their details, **who invited them** (a *self join*: `users` joined to `users` through `referred_by`), their investments, the people they invited, and their company.
- **Deactivate / Reactivate** → `POST /api/admin/users/:id/active { active }`. Admin accounts can't be changed: the query refuses, and the route answers 400.
- The SQL is in `database/queries/admin_queries.sql` under `users_list`, `users_count`, `user_detail`, `user_investments`, `user_referrals`, `user_company`, `set_user_active`.
- The tables, pager and drawer come from Anushervon's `js/admin/admin.js` (`buildTable`, `renderPager`, `openDrawer`).

---

## 5. Your HTML and CSS

**Your HTML pages** all start with the same `<head>` (fonts, `css/styles.css`, `theme-boot.js`, the five scripts with `defer`). They differ in `<body data-page="…">` and their form boxes. Every text has `data-i18n="key"`, so it can be translated. Every input has a `<label for="…">` and a `<p class="field-error" id="…-error">`. Things to know in each:
- `register.html`: `#step-role` (the role cards, `.role-picker`) and `#step-details` (the form, hidden at first), `#register-notice`, `#register-btn`.
- `invest.html`: `#amount`, the calculator result `.calc-result` (`#share`, `#share-text`), the payment method radios (`.method-picker`), the risk box `#risk`.
- `payment.html`: the fake bank card `#pay-card` (`.pay-card`), `#pay-done`, the DEMO badge.

**Your CSS** (in the shared `css/styles.css`; nobody owns the whole file):
- **9. Notices:** `.notice`, `.notice-error` (red), `.notice-success` (green).
- **11. Forms:** `.field`, inputs, `:focus`, the red state `.field.is-invalid`, `.field-error`, the role cards (`.role-option:has(input:checked)` lights up the chosen card), the login / register boxes with a photo (`.auth-split`, `.auth-photo`).
- **13. Demo payment:** `.pay-card`, `.pay-head`, `.demo-badge`, `.pay-lines`.
- In **16:** `.profile-grid`, `.method-picker`, `.listing-overview`, `.listing-round`.
- In **18. Phones:** the 22 px tick boxes (`.check input`) and the 44 px buttons apply to your forms.

---

## 6. How to show your part at the defense

1. **R4, empty form:** open `register.html` → choose Investor → Next → press "Create account" with everything empty. A red message appears under **each** field and the cursor jumps to the first one. **The page does not reload.**
2. **Wrong values:** email `abc`, phone `123`, a birth date making you 16, different passwords: each gets its own message.
3. **Server answer:** fill it correctly but use an email that already exists (e.g. `investor@ortaq.demo`). The server answers **409**, and the message appears under the email field. Show it in DevTools → Network: `POST /api/auth/register`, status 409, the JSON body.
4. **Success:** a new email → **201**, green message, logged in, sent to the marketplace.
5. **Admin:** log in as `darkhan@ortaq.kz` (password `demo12345`) → Admin → **Registrations** → the new user is at the top. Click it to show the drawer.
6. **Calculator:** open any company → type 50000 in the calculator: the share changes on every key. Type 10 → "too low", the box goes grey.
7. **Full money flow:** Invest → Pay → Download certificate (a PDF opens) → Portfolio.

---

## 7. Questions the teacher may ask you

**"Why check the form in the browser AND on the server?"**
The browser check is fast and friendly, but anyone can skip it (turn off JS, send a request with Postman). The server must never trust the browser, so `lib/validate.js` checks again. The database checks a third time with constraints.

**"What does `event.preventDefault()` do?"**
A form's default action is to reload the page and send the data the old way. `preventDefault` stops that, so we can check the fields and send them ourselves with `fetch`.

**"Why the `input` event for the calculator and not `change`?"**
`input` fires on every key press, so the share is live. `change` fires only when you leave the field.

**"How is the password stored?"**
As a bcrypt hash (`bcrypt.hash(password, 10)`), which can't be turned back into the password. Login compares with `bcrypt.compare`.

**"What happens if two people register with the same email at the same moment?"**
The UNIQUE constraint in the database accepts only the first. The second gets 409 "An account with this email already exists."

**"What does 201 mean, and 400, 409?"**
201 means created (a new user). 400 means the data is wrong (with `fields`). 409 means a conflict with existing data (email or phone already taken).

**"Why is login's error message the same for a wrong email and a wrong password?"**
If they were different, someone could find out which emails have accounts.

**"What is a transaction in `POST /api/investments`?"**
The investment and its first payment are saved together (`BEGIN … COMMIT`). If either fails, `ROLLBACK` saves neither, so you never get an investment without a payment.

---

## 8. Your commits

The team worked on Anushervon's laptop, so most of the code was committed under his name (the README explains this). If you make more improvements in **your** files (the list at the top), you can commit them from your own computer with your own name and open a pull request:

```bash
git checkout main && git pull
git checkout -b darkhan/final
# … edit your files, test at http://localhost:3000 …
git add js/darkhan.js register.html          # only the files you changed
git commit -m "Explain what you changed in one line"
git push -u origin darkhan/final
```

Then open a pull request on GitHub and merge it.
