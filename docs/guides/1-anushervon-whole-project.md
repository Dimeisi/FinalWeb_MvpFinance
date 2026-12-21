# ORTAQ — how the whole project works (Anushervon's guide)

This guide is for Anushervon. It explains the whole project from the top down:

1. [The big picture](#1-the-big-picture): the three parts and how they talk
2. [How we built it, step by step](#2-how-we-built-it-step-by-step)
3. [One click, followed all the way](#3-one-click-followed-all-the-way): what really happens when someone opens the marketplace
4. [How a page starts](#4-how-a-page-starts): the five scripts and their order
5. [Logging in](#5-logging-in-tokens): tokens, roles, protected routes
6. [The database](#6-the-database): tables, views, triggers, sample data
7. [Every file, one line each](#7-every-file-one-line-each)
8. [Who owns what: JS, server, admin, **HTML and CSS**](#8-who-owns-what)
9. [**Your part in detail**](#9-your-part-in-detail): `anushervon.js`, the server, the admin pages
10. [Questions the teacher may ask you](#10-questions-the-teacher-may-ask-you)

The other three members have their own guides in this folder: `2-darkhan.md`, `3-sabina.md`, `4-asem.md`.

---

## 1. The big picture

ORTAQ is a website where small Kazakh businesses sell a small share of their company, and ordinary people buy that share online from ₸25,000. It has three parts, and each part runs in a different place:

```
 ┌──────────────────────────┐   fetch("/api/…")   ┌──────────────────────────┐   SQL    ┌──────────────────────┐
 │  1. THE BROWSER          │ ──────────────────► │  2. THE SERVER           │ ───────► │  3. THE DATABASE      │
 │  HTML  = what is there   │                     │  Node.js + Express       │          │  PostgreSQL           │
 │  CSS   = how it looks    │ ◄────────────────── │  server/app.js           │ ◄─────── │  16 tables, 4 views,  │
 │  JS    = what it does    │      JSON answer    │  server/routes/*.js      │   rows   │  5 triggers           │
 └──────────────────────────┘                     └──────────────────────────┘          └──────────────────────┘
   the 19 .html files,            folder: server/                                   folder: database/
   css/, js/, images/
```

- **The browser** shows the pages. It never talks to the database directly. When a page needs data (company cards, a portfolio), JavaScript asks the server with `fetch`.
- **The server** (`server/app.js`) does two jobs:
  1. It sends the page files (`marketplace.html`, `css/styles.css`, …) to the browser.
  2. It answers the API: addresses that start with `/api/…`. For each one it checks who is asking, checks the data, runs SQL, and sends back **JSON** (data as text, like `{ "companies": [...], "total": 179 }`).
- **The database** keeps everything permanently: users, companies, rounds, investments, payments, certificates. It also **calculates** numbers (views) and **guards** rules (constraints and triggers), so even a mistake in the server cannot save wrong data.

**Why three parts?** The browser can't be trusted (anyone can change JavaScript in their browser), and it can't keep data for everyone. The server is the gatekeeper and the database is the memory.

**Two copies of the site exist:**

| Where | Address | How it works |
|---|---|---|
| Your laptop (for the defense) | `http://localhost:3000` | `npm start` in `server/` runs the server; the database is your local PostgreSQL |
| Online | `https://ortaq-api-e7dy.onrender.com` | Render runs the same `server/app.js` with a Render database. The free plan sleeps after 15 minutes without visitors, and the first visit then takes up to a minute. `FRONTEND_ORIGIN` and `/api/health` are set in `render.yaml` |

There is also a GitHub Pages copy (`dimeisi.github.io/FinalWeb_MvpFinance`). It only shows the pages and sends its API calls to the Render server. `API_BASE` in `js/anushervon.js` decides where the API is (explained in [section 9](#91-talking-to-the-server)).

---

## 2. How we built it, step by step

This is the real order, taken from the git history.

| Date | What happened | Who |
|---|---|---|
| 25 Nov | Darkhan created the GitHub repository (`Dimeisi/FinalWeb_MvpFinance`), the first README and the logo | Darkhan |
| 27 Nov | **First full version**, called "Üles" at that time: the Express + PostgreSQL server (log in, listings, investments, PDF certificates); the design (header, footer, burger menu, dark theme, EN/RU); the home page, marketplace with search/filter/sort, company page and equity calculator; login, registration with checks, investing, the demo payment, portfolio; the business side (listing form, dashboard) and the FAQ accordion | Anushervon |
| 29 Nov | Redesign (blue theme, one public site for everyone, profile page). Darkhan's "v2": white background, fixed login and registration, burger menu, new logo. Then the name became **ORTAQ** with the green colours | Both |
| 30 Nov | The site was connected to the Render server; the Midterm 2 features were listed in the README; unused files removed. **The Midterm 2 was graded here.** | Anushervon |
| Midterm feedback | "On a narrow phone (320–360 px) the site is unreadable." The header did not fit, so the phone zoomed out. Fixed with smaller header rules below 400 px and 340 px (`css/styles.css` section 4) | — |
| 21 Dec | **The final version:** the full database (16 tables, views, triggers, two years of sample data); the server split into one file per area (`routes/`); the **admin panel** (overview, rounds, live investments, registrations, companies, SQL insights) | Anushervon |
| 21 Dec | Redesign with real photos, and the **phone version made better** (the teacher's second comment): buttons at least 40 px, two tiles per row, tables become cards on phones (`css/styles.css` section 18) | Anushervon |
| 21 Dec | Pitch slides (`docs/presentation.pdf`), full team names, README fixes table | Anushervon |
| 21 Dec | **Speed fix** for the online copy: the server remembers slow answers; grey placeholder cards; a "waking up the server" note | Anushervon |

The final work went to `main` through pull requests from the branch `anushervon/dev`: Darkhan merged #7, and you merged #8 yourself.

---

## 3. One click, followed all the way

Someone types `localhost:3000/marketplace.html`. Here is everything that happens, in order. If you understand this section, you understand the project.

**Step 1 — the browser asks for the page.**
The server (`server/app.js`) has a rule `app.get('/:page', …)`. It checks that `marketplace.html` is one of the project's `.html` files and sends it back. It never sends `server/`, `database/` or `.env`: only `css/`, `js/`, `images/`, `admin/` and the `.html` pages are public.

**Step 2 — the browser reads the HTML** (`marketplace.html`). The `<head>` loads:
- `css/styles.css`: all the looks;
- `js/theme-boot.js` (no `defer`, so it runs at once): if the visitor chose dark mode, it adds the class `dark` before anything is drawn, so the page never flashes white;
- five scripts **with `defer`**: `translations.js → anushervon.js → darkhan.js → sabina.js → assem.js`. `defer` means "download now, run after the HTML is read, in this order".

The `<body data-page="marketplace">` contains empty boxes with ids: `#cards`, `#search`, `#sort`, `#status-filter`, `#industry-chips`. It also contains a "Loading…" text and 6 grey placeholder cards, so the page never looks broken while waiting.

**Step 3 — the scripts run.** The first four files only *define* functions (they don't do anything yet). `assem.js` comes last and says "when the page is ready (`DOMContentLoaded`), start everything":

```js
renderHeader(); renderFooter(); renderAccount();   // Anushervon: header, footer, Log in / name
applyRoleVisibility(); translatePage();            // Anushervon / shared: role-only parts, EN or RU text
setupBurger();                                     // Sabina: phone menu
setupTheme(); setupLanguage();                     // Asem: dark mode button, EN/RU button
setupTabs(); setupFaq(); setupReveal();            // Asem: tabs, FAQ, scroll animation
loadWatchlist();                                   // Sabina: which companies this investor saved
PAGE_STARTS[document.body.dataset.page]();         // → initMarketplace()  (Anushervon)
```

**Step 4 — `initMarketplace()` asks for the cards** (`js/anushervon.js`). It draws the industry chips, then calls `load()`:

```js
loadCompanies({ q: '', industry: '', status: 'raising', sort: 'recommended', limit: 24, offset: 0 })
  → api('/api/companies?status=raising&sort=recommended&limit=24&offset=0')   // empty values are left out
  → fetch(API_BASE + '/api/companies?…')
```

**Step 5 — the server receives `GET /api/companies`** (`server/app.js`). The request passes through these steps in order:
1. `cors`: is this website allowed to call the API?
2. `express.json`: read a JSON body, if there is one;
3. the cache rule: this is a GET, so nothing is forgotten;
4. the routers: `/api/auth`, `/api/lookups`, `/api/watchlist` and `/api/admin` don't match, so it reaches `routes/companies.js`, `router.get('/companies')`.

**Step 6 — `listCompanies(req.query)` builds the SQL** (`server/routes/companies.js`):
- Every value from the visitor goes into `params` and is used through `$1, $2, …` (placeholders), so a visitor can never inject SQL.
- The sort comes from a fixed list `SORTS` that we wrote; visitor text never becomes SQL.
- It first asks `remember(key, …)` (`server/lib/cache.js`): "have I answered exactly this in the last 5 minutes?" If yes, it returns the saved answer in about 1 ms. If no, it runs:

```sql
SELECT *, COUNT(*) OVER () AS total_matches
FROM company_cards
WHERE status = $1
ORDER BY featured DESC, (status = 'raising') DESC, progress_pct DESC, id
LIMIT $2 OFFSET $3
```

`COUNT(*) OVER ()` gives the number of all matches (for "179 businesses") in the same query as the 24 rows of the page.

**Step 7 — the database calculates.** `company_cards` is a **view** (a saved SELECT, not a table). It is built from two more views:

```
company_cards  = each company + its latest public round
  └─ round_progress   = each round + raised money, number of investors, % of goal
       └─ paid_investments = each investment that has a SUCCESSFUL payment (+ equity %, fee)
```

Nothing like "raised so far" is stored; it is always calculated from the payments, so it can never be out of date.

**Step 8 — the answer comes back** as JSON: `{ "companies": [ {id, name, industry, raised, funding_goal, …}, … ], "total": 179 }`.

**Step 9 — the browser draws the cards.** `renderCards()` replaces the grey placeholders with `renderCompanyCard(company)` for each company. Each card is built with `el()` and `textContent`, never `innerHTML` with database text, so a company called `<script>…` would show as plain text. Each card gets Sabina's ♡ button (`createSaveButton`) on the photo.

**Step 10 — the visitor changes a filter.** Each chip, the search box (after a 300 ms pause in typing), Status and Sort call `load()` again, so it's a new request and a new SQL query. `requestNo` makes sure that if two answers come back in the wrong order, only the newest is drawn.

---

## 4. How a page starts

Every public page has the same `<head>` and differs only in `<body data-page="…">` and its boxes.

```
<body data-page="company">            assem.js → PAGE_STARTS.company → initCompanyPage()   (anushervon.js)
<body data-page="register">           assem.js → PAGE_STARTS.register → initRegisterPage() (darkhan.js)
<body data-page="watchlist">          assem.js → PAGE_STARTS.watchlist → initWatchlistPage() (sabina.js)
<body data-page="home">               assem.js → PAGE_STARTS.home → initHomePage()        (assem.js)
```

| Page | `data-page` | Start function | In file |
|---|---|---|---|
| `index.html` | home | `initHomePage` | assem.js |
| `marketplace.html` | marketplace | `initMarketplace` | anushervon.js |
| `company.html` | company | `initCompanyPage` | anushervon.js |
| `portfolio.html` | portfolio | `initPortfolioPage` | anushervon.js |
| `raise.html` | raise | `initRaisePage` | anushervon.js |
| `register.html` | register | `initRegisterPage` | darkhan.js |
| `login.html` | login | `initLoginPage` | darkhan.js |
| `listing-new.html` | listing | `initListingPage` | darkhan.js |
| `dashboard.html` | dashboard | `initDashboardPage` | darkhan.js |
| `invest.html` | invest | `initInvestPage` | darkhan.js |
| `payment.html` | payment | `initPaymentPage` | darkhan.js |
| `profile.html` | profile | `initProfilePage` | darkhan.js |
| `watchlist.html` | watchlist | `initWatchlistPage` | sabina.js |

**Why one file per member and not one file per page?** The assignment grades each member's own features, so each person's code is in a file with their name. The files share helpers: everyone uses your `api()`, `el()` and `showNotice()`, and everyone uses `t()` from `translations.js`.

**The admin pages** (`admin/*.html`) work differently: they load `translations.js`, `anushervon.js`, `darkhan.js`, `sabina.js` (for the helpers), then `js/admin/admin.js` (the frame) and **one** page script, e.g. `js/admin/rounds.js`. Each page script starts itself with `document.addEventListener('DOMContentLoaded', …)`, but only if `IS_ADMIN` is true.

**Languages.** HTML text has `data-i18n="market.title"`. `translatePage()` replaces it with `STRINGS.en['market.title']` or `STRINGS.ru[…]`. Text made by JavaScript uses `t('key')`. When the language button is clicked, Asem's code fires a `languagechange` event, and every page that drew things with JavaScript listens and draws them again.

---

## 5. Logging in (tokens)

1. **Register or log in** (Darkhan's pages) → `POST /api/auth/register` or `/api/auth/login`.
2. The server checks the password with **bcrypt** (passwords are stored only as hashes, never as text) and creates a **token** (`createToken` in `server/middleware/auth.js`). A token is a signed text containing `{ id, role }`, valid for 7 days. Only the server knows the secret (`JWT_SECRET` in `.env`), so nobody can forge one.
3. The browser saves the token and the user in `localStorage` (`saveSession` in your file).
4. Every later `api()` call adds the header `Authorization: Bearer <token>`.
5. On the server, protected routes use `investorOnly`, `businessOnly` or `adminOnly` (from `middleware/auth.js`). They check the token, then put `{ id, role }` into `req.user`. No token → **401**. Wrong role → **403**.
6. If the server answers 401 (token expired), `api()` calls `clearSession()`, so the header shows "Log in" again.

**Roles change the site:** `NAV` in your file has a different menu for `guest`, `investor`, `business` and `admin`. Elements with `data-for="guest business"` are shown only to those roles (`applyRoleVisibility`).

---

## 6. The database

All of it is in `database/schema.sql` (structure) and `database/seed.sql` (data). The long explanation is in `docs/database-design.md`.

**16 tables in three groups:**
- **Lists (lookup tables):** `roles`, `regions`, `cities`, `industries`, `company_stages`, `round_statuses`, `payment_statuses`, `payment_methods`. Fixed choices live here, not as free text.
- **People and companies:** `users`, `companies` (one per business owner), `funding_rounds` (a company can raise several times), `round_status_history`, `watchlist`.
- **Money:** `investments` (an investor chose an amount), `payments` (each attempt to pay; only a `success` payment means the money arrived), `certificates`.

**4 views** calculate every derived number: `paid_investments`, `round_progress`, `company_cards`, `platform_revenue` (ORTAQ's 5% fee per month).

**5 triggers** guard rules that span several tables:

| Trigger | When | What it does |
|---|---|---|
| T1 | before an investment is saved | the round must be raising; the amount must be ≥ the minimum and ≤ what is left |
| T2 | before a payment becomes `success` | the round must still have room (no overfunding) |
| T3 | after a successful payment | if the goal is reached, mark the round `funded` |
| T4 | after a successful payment | issue the ownership certificate |
| T5 | after a round's status changes | write it into `round_status_history` |

**Checks happen three times:** in the browser (fast messages), on the server (`server/lib/validate.js`, because anyone can skip the browser), and in the database (constraints and triggers, the last line of defence). When the database refuses something, `server/lib/db-errors.js` turns its error into a clear message.

**The sample data** (1,100 companies, 2,604 users, ~29,000 investments, Jan 2025 – Dec 2026) is made by `database/generator/generate.js`. It writes every investment and payment in time order, so every row goes through the same triggers as the real site. A fixed random seed means it produces the same file every time.

**Commands** (in `server/`):

| Command | What it does |
|---|---|
| `npm run db:setup` | deletes everything, runs `schema.sql` then `seed.sql`, then `ANALYZE` (~15 s) |
| `npm run db:analyze` | only updates PostgreSQL's statistics (data stays). Run once on a hosted database |
| `npm run db:generate` | writes `database/seed.sql` again from the generator |
| `npm start` | starts the server at `http://localhost:3000` |

---

## 7. Every file, one line each

### Website pages (project folder)

| File | What it is |
|---|---|
| `index.html` | home page: hero with search, numbers, "Raising now" cards, industry chart, how it works, FAQ |
| `marketplace.html` | all businesses: search, industry chips, status, sort, "Show more" |
| `company.html` | one company: cover photo, tabs (about / use of funds / risks), funding panel, calculator, funding history, similar companies |
| `raise.html` | the page for business owners: why ORTAQ, "plan your round" calculator, bank vs ORTAQ table, funded examples, FAQ |
| `register.html` | sign up in two steps: choose investor or business, then the details form |
| `login.html` | log in |
| `invest.html` | choose an amount and payment method for one company |
| `payment.html` | the demo bank: pay or cancel, then download the certificate |
| `portfolio.html` | the investor's investments, totals, chart, certificates |
| `watchlist.html` | the investor's saved companies |
| `listing-new.html` | a business applies for a funding round (first round or the next one) |
| `dashboard.html` | the business follows its round: raised, investors, rounds |
| `profile.html` | edit your details and password (and the company text, for a business) |
| `admin/index.html` | admin overview: numbers and charts |
| `admin/rounds.html` | funding rounds by status, approve / reject |
| `admin/investments.html` | the newest investments, refreshed every 10 s |
| `admin/users.html` | registrations (all users), with details |
| `admin/companies.html` | add a company, list, delete |
| `admin/insights.html` | 10 SQL queries with their results and their SQL text |

### Styles, scripts, images

| File | What it is |
|---|---|
| `css/styles.css` | the look of the whole public site, in numbered sections (see [section 8](#8-who-owns-what)) |
| `css/admin.css` | the look of the admin panel (it also uses `styles.css` for colours and buttons) |
| `js/theme-boot.js` | 10 lines: applies dark mode before the page is drawn |
| `js/translations.js` | all English and Russian text, `t()`, `translatePage()`, `setLanguage()` |
| `js/anushervon.js` | server connection, helpers, header/footer/account, company cards, marketplace, company, portfolio, raise |
| `js/darkhan.js` | form helpers, equity calculator, register, login, listing, dashboard, invest, payment, profile |
| `js/sabina.js` | burger menu, watchlist (♡ and counter), watchlist page, bar chart |
| `js/assem.js` | dark theme, tabs, FAQ, scroll animation, language button, home page, **starting every page** |
| `js/admin/admin.js` | admin frame: access check, sidebar, tables, pager, drawer, column chart |
| `js/admin/overview.js`, `rounds.js`, `investments.js`, `users.js`, `companies.js`, `insights.js` | one script per admin page |
| `images/favicon.svg` | the logo mark |
| `images/photos/` | WebP photos: two per industry (`food-1.webp`, `food-1-sm.webp`, …) and page photos |

### Server (`server/`)

| File | What it is |
|---|---|
| `app.js` | starts Express: CORS, JSON, the cache rule, all routes, the pages, the error handler, preparing common answers |
| `db.js` | the PostgreSQL connection pool; `db:setup` and `db:analyze` |
| `package.json` | the libraries (express, pg, bcryptjs, jsonwebtoken, cors, pdfkit) and the `npm run …` commands |
| `.env.example` | template for `.env` (database address, JWT secret). The real `.env` is never on GitHub |
| `routes/companies.js` | marketplace list, one company, home numbers, a business's own company/rounds/dashboard |
| `routes/admin.js` | everything under `/api/admin/…` |
| `routes/auth.js` | register, log in, my details, change password |
| `routes/investments.js` | invest, payment, retry, portfolio, certificate PDF |
| `routes/watchlist.js` | save / unsave / list saved companies |
| `routes/lookups.js` | lists for forms: industries, cities, stages, payment methods |
| `lib/validate.js` | server-side checks of every form, one message per field |
| `lib/db-errors.js` | turns database errors (constraint names, trigger messages) into clear messages |
| `lib/queries.js` | reads the named queries from `database/queries/admin_queries.sql` |
| `lib/cache.js` | remembers slow answers for 5 minutes |
| `middleware/auth.js` | tokens: `createToken`, `requireAuth`, `investorOnly`, `businessOnly`, `adminOnly` |
| `certificate/certificate.js` + `fonts/` | draws the PDF certificate with pdfkit |

### Database, docs, settings

| File | What it is |
|---|---|
| `database/schema.sql` | all tables, indexes, views, triggers |
| `database/seed.sql` | the generated data (72,000 lines; never edit by hand) |
| `database/queries/admin_queries.sql` | every admin query, each with `-- name:`, `-- title:` and `-- topics:` |
| `database/generator/` | `generate.js` (the generator), `lists.js` (names, cities, words), `featured-companies.js` (12 hand-written companies), `lookups.sql` |
| `docs/database-design.md`, `docs/er-diagram.svg` | the database explained, and the diagram |
| `docs/presentation.html` → `.pdf`, `docs/slides/` | the pitch slides and their screenshots |
| `docs/guides/` | these guides |
| `render.yaml` | settings for the online copy on Render |
| `README.md` | what the teacher reads first: team, fixes, how to run, API, database |
| `ORTAQ-team-notes/` | private notes; in `.gitignore`, so they are not on GitHub |

---

## 8. Who owns what

### JavaScript, server, admin (already agreed, in the README)

| Member | Website JS | Server | Admin page |
|---|---|---|---|
| **Anushervon** | `js/anushervon.js` (R3 cards + Sort) | `app.js`, `db.js`, `routes/companies.js`, `routes/admin.js` (add + delete company), `lib/cache.js` | `admin.js` (frame), `overview.js`, `insights.js`, `companies.js` |
| **Darkhan** | `js/darkhan.js` (R4 registration + calculator) | `routes/auth.js`, `routes/investments.js`, `lib/validate.js` | `users.js` (registrations) |
| **Sabina** | `js/sabina.js` (R1 burger + favourites) | `routes/watchlist.js` | `investments.js` (live) |
| **Asem** | `js/assem.js` (R2 theme + tabs/FAQ) | `routes/lookups.js` | `rounds.js` (approve / reject) |

Shared by everyone: `js/translations.js`, the database files, `lib/db-errors.js`, `lib/queries.js`, `middleware/auth.js`.

### HTML: who takes which page

The simple rule: **whoever's JavaScript runs the page owns its HTML**, because they can explain every id in it.

| Member | HTML pages |
|---|---|
| **Anushervon** | `marketplace.html`, `company.html`, `portfolio.html`, `admin/index.html`, `admin/companies.html`, `admin/insights.html` |
| **Darkhan** | `register.html`, `login.html`, `listing-new.html`, `dashboard.html`, `invest.html`, `payment.html`, `profile.html`, `admin/users.html` |
| **Sabina** | `watchlist.html`, `admin/investments.html`, and the header and footer (built in JS by `renderHeader`/`renderFooter`, but her burger and ♡ counter live there) |
| **Asem** | `index.html`, `raise.html`, `admin/rounds.html` |

Notes:
- `raise.html` goes to **Asem**, although `initRaisePage` is in your file. It is a landing page like the home page: the FAQ accordion and the scroll animation are hers, and the page is mostly text and sections. If the teacher asks about its small "Plan your round" calculator, that is yours (`initRaisePage`).
- Sabina has fewer pages, so she takes more of the CSS (below).

### CSS: is there a shared file?

**Yes.** There are only two CSS files, and both are shared:

- **`css/styles.css`**: one file for the whole public site, used by every page;
- **`css/admin.css`**: one file for the admin panel.

Nobody owns a whole file. Each person owns **sections** of it (`styles.css` is split into numbered sections with a heading comment like `/* ---------- 7. Marketplace ---------- */`). There is no section 17; the numbers just go from 16 to 18.

| Section of `css/styles.css` | What it styles | Owner |
|---|---|---|
| 1. Colours and sizes | `:root` colours and `.dark` colours (the dark theme) | **Asem** |
| 2. Base | page background, fonts, headings, links, focus ring, `.container`, `.hidden` | **Asem** |
| 3. Buttons | `.btn`, `.btn-primary` (black pill), `.btn-outline`, `.link-btn` | **Sabina** |
| 4. Header | logo, menu, icon buttons, **burger**, **♡ counter**, account, the narrow-phone header fix | **Sabina** |
| 5. Footer | footer columns | **Sabina** |
| 6. Page sections | `.band`, the photo hero, hero search, numbers row, promises (home and raise pages) | **Asem** |
| 7. Marketplace | search box, industry chips, toolbar, result count | **Anushervon** |
| 8. Company cards | the card, photo, pill, funding bar, facts, status colours (the `.save-btn` ♡ rules inside belong to **Sabina**) | **Anushervon** |
| 9. Notices | the green / red message boxes | **Darkhan** |
| 10. Company page | cover, layout, funding panel, `.facts`, calculator result (`.tabs`/`.tab` inside belong to **Asem**) | **Anushervon** |
| 11. Forms | fields, inputs, red error state, role picker, login/register boxes | **Darkhan** |
| 12. Tables, portfolio, dashboard | tables, number tiles (`.summary-row`) | **Anushervon** |
| 13. Demo payment | the fake bank card | **Darkhan** |
| 14. FAQ accordion | `.faq-item`, opening animation, fee table (`.toast` at the end belongs to **Sabina**) | **Asem** |
| 15. Scroll animations | `.reveal` → `.visible`, cards appearing one after another | **Asem** |
| 16. Charts and extra sections | `.bar-chart` (**Sabina**); home and raise page parts (`.feature`, `.plan-result`, `.compare`, `.check-list`) (**Asem**); profile, listing, payment methods (`.profile-grid`, `.listing-*`, `.method-picker`) (**Darkhan**); `.load-more` (**Anushervon**) | mixed, as listed |
| 18. Phones | every phone rule (≤ 640 px, ≤ 480 px): the teacher's feedback | **Anushervon** wrote it; each person explains the lines for their own pages |
| 19. Waiting for the server | grey placeholder cards, "waking up" note | **Anushervon** |

| Part of `css/admin.css` | Owner |
|---|---|
| Sidebar, content, KPI tiles, charts, insights, companies form, Phones | **Anushervon** |
| Tables, tabs, paging, the detail drawer | **Anushervon** wrote them; Darkhan (users), Sabina (investments) and Asem (rounds) use them on their pages and should know them |

### About commits

The team worked together on your laptop, so almost every commit is under your name (23), plus Darkhan's own account (10: the repository, the logo, "v2", the merges). The README's "About the commit history" note explains this to the teacher, and the ownership tables above show who wrote what. If a member makes more changes later from their own computer, their guide shows how to commit them.

---

## 9. Your part in detail

You own the most code: the core that every page depends on, three pages, the server's main files and the admin frame. Below is everything, in the same order as the files.

### 9.1 Talking to the server

**`js/anushervon.js`, section 1**

**Where is the server?** (`API_BASE`)
```js
const API_BASE = location.hostname.endsWith('github.io')
  ? RENDER_URL                                                       // the GitHub Pages copy → Render
  : location.protocol === 'file:' || IS_LIVE_SERVER ? 'http://localhost:3000' : '';
```
- Opened from the server itself (`localhost:3000` or Render): `''`, meaning "the same address".
- Opened as a file, or with VS Code Live Server (port 5500/5501): the local server.
- Opened from GitHub Pages: the Render server.

**The login session** is two keys in `localStorage`: `ortaq-token` and `ortaq-user`. The functions are `getToken`, `getUser` (reads and `JSON.parse`s), `saveSession`, `clearSession`.

**`ApiError`** is an `Error` with two more fields: `status` (400, 401, 404, 409, …) and `fields` (messages per form field, e.g. `{ email: 'An account with this email already exists.' }`). Darkhan's forms read `err.fields` to put each message under its field.

**`api(path, options)`, the most important function in the project.** Every page uses it.
```js
const data = await api('/api/companies');                               // GET
await api('/api/watchlist/5', { method: 'PUT' });                       // PUT, no body
await api('/api/auth/login', { method: 'POST', body: { email, password } });
```
What it does:
1. It builds the headers: `Content-Type: application/json`, plus `Authorization: Bearer <token>` if logged in.
2. It calls `startWaiting()`, then `fetch(API_BASE + path, { method, headers, body: JSON.stringify(body) })`.
3. If `fetch` itself throws, the server can't be reached: it throws `ApiError(t('error.network'), 0)`.
4. `finally { stopWaiting() }` always runs, whether the request worked or not.
5. It reads the JSON. If the status isn't OK: on 401 it calls `clearSession()`, then throws `ApiError(data.error, status, data.fields)`.
6. Otherwise it returns the data.

**`startWaiting` / `stopWaiting`** count the requests that are still waiting. When the first one starts, a 5-second timer starts. If it fires, the note "Waking up the server…" (`<p class="slow-note" role="status">`) is added at the bottom. When the last request finishes, the timer is cleared and the note removed. This is for the free Render server, which sleeps.

**`downloadFile(path, name)`** is used for the PDF certificate. It needs the token, so a normal link won't work. It `fetch`es the file as a **blob**, makes a temporary URL for it, clicks a hidden `<a download>`, then cleans up.

### 9.2 Small helpers

**Section 2.** These are used everywhere.

| Function | What it does | Example |
|---|---|---|
| `moneyShort(n)` | short money for cards | `₸1.5B`, `₸1,5 млрд` |
| `moneyFull(n)` | full money for forms | `₸250,000` / `₸250 000` |
| `percent(v, digits)` | a percentage in the right format | `0.2%` |
| `formatDate(v)` | `15 Jan 2027` / `15 янв. 2027 г.` | |
| `getParam('id')` | reads `?id=3` from the address | `"3"` |
| `el(tag, class, text)` | creates an element with `textContent`. **This is why we never need `innerHTML` for data** | `el('h2', 'card-title', company.name)` |
| `currentPage()` | `"marketplace.html"` | used for `?next=` after login |
| `showNotice(box, message, type)` | a green / red message box (`role="alert"` for errors, so screen readers read it) | |
| `summaryCard(value, label)` | a number tile (portfolio, dashboard) | |
| `requireUser(role)` | for pages that need a login: no user → send to `login.html?next=…`; wrong role → show a message instead of the page | `requireUser('investor')` |

All of them use `Intl.NumberFormat` with `locale()`, so the numbers follow the chosen language.

### 9.3 Header, footer, account

**Section 3**

- **`NAV`**: the menu for each role. A guest sees Invest / Raise / How it works; an investor sees Explore / Watchlist / Portfolio; a business sees Dashboard / My listing / Raise; an admin sees Admin / Explore.
- **`renderHeader()`**: builds the header once with a template (`innerHTML`). This is allowed because the template contains **only our own text** from `t()`, never user data. It contains the skip link (for keyboard users), the logo, the menu, the ♡ link, the EN/RU button, the theme button, the account box and the burger. Then it calls `renderNav()`.
- **`renderNav()`**: fills the menu for the current role, marks the current page with `aria-current="page"`, and shows the ♡ only to investors. It runs again when the language changes.
- **`applyRoleVisibility()`**: elements with `data-for="guest business"` are hidden unless the visitor has one of those roles.
- **`renderFooter()`**: the footer with links.
- **`renderAccount()`**: shows "Log in" + "Get started", or the user's first name (a link to the profile; `textContent`, because it is user text) + "Log out".

**Why build the header in JavaScript?** It is the same on 13 pages. Built once in JS, a change is made in one place instead of 13 HTML files, and the menu can depend on the role.

### 9.4 Company cards

**Section 4**

- `progressOf(c)`: % of the goal raised (from the database's `progress_pct`), at most 100.
- `equityOffered(c)`: `funding_goal ÷ valuation × 100`, the share the company sells in this round.
- `cityName(c)`: the Russian city name when the language is RU.
- `daysLeft(c)` and `createDeadline(c)`: "18 days left", "Last day", or the status if the round ended.
- `createShareBar(c)`: the green bar. Its width is a CSS variable: `bar.style.setProperty('--pct', '62%')`. It has `role="img"` and an `aria-label` like "62% funded".
- `createStatus(status)`: a coloured label (`status-raising`, `status-funded`, …).
- `stackOnPhones(table)`: gives every cell a `data-label` with its column name, so on phones CSS can show each row as a card ("Amount: ₸50,000").
- `companyPhoto(c, size)`: every industry has two photos, and `id % 2` picks one, so cards next to each other look different. `-sm` is the 800 px version for cards.
- **`renderCompanyCard(company, onWatchChange)`**: builds one `<article class="company-card">`: photo (lazy-loaded) with the days-left pill, Sabina's ♡ button, name with link (`company.html?id=…`), industry · city, tagline, funding bar, raised / goal, valuation / equity / minimum, number of investors.
- **`loadCompanies(params)`**: removes empty values and calls `api('/api/companies?…')`. Used by the marketplace, the home page (Asem), the company page (similar companies) and the raise page.
- `loadLookups()`: loads `/api/lookups` **once per page** (it keeps the promise), and `fillCitySelect(select)` fills a city `<select>`. Darkhan's forms use these.

### 9.5 The marketplace (R3 + Sort)

**`initMarketplace()`: your graded features**

These are the state variables. They live inside the function, so they belong only to this page:
```js
let activeIndustry = 'all';   // which chip is pressed
let shown = [];               // cards on the page now
let total = 0;                // how many match in the database
let requestNo = 0;            // to ignore old answers
```
- `renderChips()` draws "All" plus the 10 industries as `<button class="chip" aria-pressed="true|false">`.
- `filters(offset)` turns the controls into query parameters: `q`, `industry`, `status`, `sort`, `limit: 24`, `offset`.
- `load(append)`:
  - It increases `requestNo` and remembers its own number.
  - It awaits `loadCompanies(...)`.
  - **If a newer request has started meanwhile, it does nothing**, because otherwise a slow old answer could overwrite a new one.
  - "Show more" calls `load(true)`: the offset is the number already shown, and the new cards are **added** to `shown`.
- `renderCards()`:
  - It writes "179 businesses".
  - If nothing matches: "No businesses match" + a **Reset filters** button (the "nothing found" message the assignment asks for).
  - Otherwise, the cards.
  - "Show more" is hidden when everything is shown.
- **Errors:** on failure, the cards are removed and a red notice shows the server's message (the "error message" requirement). "Loading…" is in the HTML from the start (the "loading" requirement).
- **Events:**
  - chips: one listener on the whole chip box (`event.target.closest('.chip')`), called *event delegation*;
  - search: on `input`, with a 300 ms timer (*debounce*), so we don't query the database on every key;
  - Status and Sort: on `change`;
  - language change: redraw the chips and cards.
- **From the home page:** the hero search sends `marketplace.html?q=…&industry=…`, and the page reads both with `getParam`.

**Where the actual filtering and sorting happen:** in the database, not in the browser. The browser only sends the choices; the server turns them into `WHERE`, `ORDER BY` and `LIMIT/OFFSET`. That is why it stays fast with 1,100 companies.

### 9.6 The company page

**`initCompanyPage()`**

1. It reads `?id=` and calls `GET /api/companies/:id` → `{ company, rounds }`. A 404 shows "Company not found"; a server error shows its message instead of "Loading…" forever.
2. `fillPage()` puts every value into its element by id (`c-name`, `c-raised`, `c-valuation`, …) with `textContent`.
3. The **Invest** button is shown only if the round is raising, not past its deadline, and the visitor is not a business.
4. `renderRounds()` builds the funding history table (every public round).
5. The **Save** button uses Sabina's `canWatch()` and `toggleWatch()`.
6. `showSimilar()` shows 3 other raising companies in the same industry, closest to their goal.
7. **The calculator:** if the round is raising, it calls Darkhan's `setupCalculator(...)` with the company. If the round has ended, the calculator panel is replaced with a short sentence.
8. The tabs (About / Use of funds / Risks) are Asem's `setupTabs()`; they work by themselves.

### 9.7 The portfolio

**`initPortfolioPage()`**

1. `requireUser('investor')`, then `GET /api/investments`.
2. It works out a status for each row:
   - **paid**: has a certificate; the row gets a *Download* button that calls `downloadFile`;
   - **pending**: a *Complete payment* link to `payment.html?ref=…`;
   - **failed**: *Try again* (`POST /api/investments/:id/retry`) if the round is still open;
   - **returned**: `isReturned()`, a paid investment in a round that missed its goal. The money went back, so there are no shares.
3. The totals count only paid, not-returned money: total invested, number of companies, number of certificates.
4. A bar chart of money per industry, made with Sabina's `renderBarChart`.
5. The table gets `stackOnPhones` for phones.

### 9.8 The raise page

**`initRaisePage()`**

- **"Plan your round":** while the business types a goal and a valuation, it shows the share sold (`goal ÷ valuation`), the share kept, ORTAQ's fee (5%) and what they receive (95%). It also shows an error if the goal is under ₸1,000,000 or the share is outside 1–49%. These are the same rules the database has.
- **Funded examples:** 3 funded companies with the most raised (`status: 'funded', sort: 'raised_desc'`).
- The "Bank loan vs ORTAQ" table gets `stackOnPhones`.

### 9.9 The server: `server/app.js`

Order matters in Express: requests go through the `app.use` lines top to bottom.

1. **CORS:** the browser blocks a website from calling another website's API unless the API allows it. Allowed: no origin (same site), anything in `FRONTEND_ORIGIN` (the GitHub Pages address on Render), and any `localhost`.
2. `express.json({ limit: '100kb' })` reads JSON bodies. Then: no body → `req.body = {}`, so the checks say "… is required" instead of crashing.
3. `GET /api/health` → `{ ok: true }` (Render uses it to see the server is alive).
4. **The cache rule:** for any request that is not GET (POST, PUT, DELETE), *after it has finished*, the server calls `forgetAll()` and `prepareCommonAnswers()`. So when someone invests or an admin adds a company, the next visitor sees it at once.
5. **The routers:** `/api/auth`, `/api/lookups`, `/api/watchlist`, `/api/admin`, then `/api` → companies, then investments. Anything else under `/api` → 404 JSON.
6. **Static files:** only `css/`, `js/`, `images/` and `admin/`, plus the `.html` pages found in the project folder. `/marketplace` works as well as `/marketplace.html`.
7. **The error handler** (the last `app.use` with 4 arguments):
   - bad JSON → 400;
   - a known database error → its clear message (`friendlyDbError`);
   - anything else → logged with `console.error`, and the visitor gets 500 "Something went wrong". Express 5 sends errors from `async` routes here automatically, so routes don't need `try/catch` everywhere.
8. **`prepareCommonAnswers()`:** when the server starts and every 4 minutes, it calculates the three answers almost every visitor needs: the home page numbers, the 3 "Raising now" cards and the first marketplace page.

### 9.10 The cache: `server/lib/cache.js`

```js
remember(key, load, renew = false)   // returns a promise of the answer
forgetAll()                          // clears everything
```
- **`saved`** is a `Map` from key to `{ time, promise }`. **It stores the promise, not the answer.** So if 10 visitors ask the same thing at the same moment, the database runs the query **once** and all 10 wait for the same promise.
- **Fresh** means less than 5 minutes old. Fresh and not `renew` → the saved promise is returned at once.
- **`renew = true`** (used by `prepareCommonAnswers`): the query runs again, but the old answer stays in use until the new one is ready, so nobody ever waits.
- **A failed query is not remembered** (`promise.catch(() => saved.delete(key))`), so the next visitor tries again.
- **The key** is the exact filters: `JSON.stringify(['companies', whereSql, params, order, limit, offset])`.

**Why it was needed:** on Render's free database the list query took ~8 seconds (it adds up ~29,000 investments through three views). On your laptop it takes 0.09 s. After the fix, the common pages answer in 0.3–0.8 s online.

### 9.11 The connection: `server/db.js`

- **`Pool`:** a few open connections to PostgreSQL that every request shares (opening a new connection each time would be slow).
- **Type parsers:** PostgreSQL sends `NUMERIC` and `BIGINT` as text; we turn them into JavaScript numbers. `DATE` stays as text like `"2027-01-15"`, so there are no time-zone shifts.
- **SSL** for hosted databases (Render), but not for localhost. The time zone is `Asia/Almaty`, so "today" is Kazakhstan's today.
- **`setup()`** (`npm run db:setup`): in **one transaction**, it runs `schema.sql`, then `seed.sql`. Either everything is built or nothing changes. Then it runs `ANALYZE` and prints the row counts.
- **`analyzeOnly()`** (`npm run db:analyze`): `ANALYZE` only, which updates PostgreSQL's statistics so it picks fast query plans.
- `if (require.main === module)`: this code runs only when the file is started directly (`node db.js`), **not** when `app.js` `require`s it. That's how one file can be both "the connection" and "the setup command".

### 9.12 The companies routes: `server/routes/companies.js`

| Route | What it does |
|---|---|
| `GET /api/companies` | `listCompanies` (see [section 3](#3-one-click-followed-all-the-way)): placeholders, `SORTS`, `limit` 1–60, one query with `COUNT(*) OVER ()`, remembered |
| `GET /api/stats` | `loadStats`: number of raising companies, paid investments, total raised, and money per industry (`GROUP BY`). Remembered |
| `GET /api/companies/:id` | one company from `company_cards` + all its public rounds from `round_progress`. `toId()` refuses ids like `abc` → 404 |
| `POST /api/companies` | (business) creates the company **and** round 1 in one transaction (`BEGIN … COMMIT`, `ROLLBACK` on error), so you never get a company without a round |
| `PUT /api/companies/mine` | (business) edits the description, `WHERE owner_id = $1`, so a business can only edit its own |
| `POST /api/companies/mine/rounds` | (business) the next round. The database's unique index `rounds_one_open_per_company` refuses it while another round is open, and `db-errors.js` turns that into "You already have a round that is open or waiting for review." |
| `GET /api/dashboard` | (business) the company, all its rounds, and the investors of the latest round |

### 9.13 The admin routes: `server/routes/admin.js`

- `router.use(adminOnly)`: **every** admin route needs an admin token. Without it, 401.
- `Q = loadQueries('admin_queries.sql')`: every admin query comes from that SQL file by name (`Q.kpis.sql`, …). `run(name, params)` runs one. The SQL lives in one readable file, and the teacher can see it there.
- `paging(query)`: a safe `limit` (1–100, default 25) and `offset` (≥ 0).
- `GET /overview`: 7 queries **in parallel** with `Promise.all` (KPIs, revenue per month, per industry, per region, payment methods, rounds per status, the latest 8 investments).

**`POST /api/admin/companies` (assignment route: add a card)**
1. It checks the founder (`validatePerson`, with the fields named `founder_first_name`, …), the email, the company (`validateCompany`) and the round (`validateRound`). Any error → **400** with `fields`.
2. The founder gets a random password nobody knows (the account exists only so the company has an owner).
3. **One transaction, three rows:** `INSERT users` (role business) → `INSERT companies` → `INSERT funding_rounds`. Then the same query the "Approve" button uses (`approve_round`), so the card appears on the marketplace at once.
4. **201** + `{ company: { id, name } }`.
5. If the founder's email or phone is already used, the database refuses (a UNIQUE constraint). The message is moved to `founder_email` / `founder_phone`, so it appears under the right field on the form.

**`DELETE /api/admin/companies/:id` (assignment route: delete a card)**
1. Bad id → **404**.
2. In a transaction: `SELECT … FOR UPDATE` **locks** the company row, so nobody can invest in it while we delete.
3. It counts the investments. If there are any → **409** "This company has investments and cannot be deleted." **Money records are never deleted** (the database also forbids it: `ON DELETE RESTRICT`).
4. Otherwise it deletes the rounds (their status history goes with them), then the company (its watchlist rows go with it) → **204** (success, no body).

**`GET /insights`:** runs 10 queries (each shows one SQL topic: GROUP BY/HAVING, subquery, self join, …) and returns each with its title, topics, the SQL text, the rows and how many ms it took.

**Shared server helpers you should also know:**
- **`lib/db-errors.js`:** `friendlyDbError(err)`.
  - `P0001` is a message from our own trigger (`RAISE EXCEPTION`), written for users → 400.
  - A known constraint name (e.g. `users_email_unique`) → 409 with a message under the right field.
  - Otherwise by error code: `23503` foreign key → 400, `23514` CHECK → 400, `23505` UNIQUE → 409.
- **`lib/queries.js`:** splits `admin_queries.sql` at every `-- name:` line, reads `-- title:` / `-- topics:`, and keeps the SQL up to the first `;`.
- **`middleware/auth.js`:** see [section 5](#5-logging-in-tokens).

### 9.14 Your admin pages

**`js/admin/admin.js`, the frame every admin page uses:**
- `requireAdmin()`: not an admin → `../login.html`. `IS_ADMIN` is set from it, and each page script starts only if it is true.
- `renderAdminShell()`: the white sidebar (Overview, Funding rounds, Live investments, Registrations, Companies, SQL insights) with a badge showing how many rounds wait for review (`updatePendingBadge`).
- `buildTable(columns, rows, onRowClick, emptyText)`: a table from a list of columns `{ label, cls, value: (row) => … }`. Rows can be clicked (and opened with Enter) to see details.
- `renderPager(box, { total, offset, limit, onChange })`: Previous / Next with "1–25 of 179".
- `openDrawer()` / `closeDrawer()`: the details panel that slides in from the right (closes with Escape or the × button).
- `columnChart(box, rows, …)`: the monthly revenue column chart. It spaces the labels so they never overlap on a phone (`every = Math.max(labelEvery, Math.ceil(52 / step))`).
- Small formatters: `tenge`, `tengeShort`, `count`, `dateTime`, `shortDate`, `pill`, `progressCell`, `twoLines`.

**`overview.js`:** the greeting ("Good morning, Anushervon"), 7 KPI tiles (the dark one, "Waiting for review", links to the rounds queue), the revenue chart (the months before April 2025 are coloured differently: ORTAQ charged a 3% launch fee then, 5% after), bar charts per industry, region and round status, a payment-methods table and the latest investments.

**`insights.js`:** one card per query: title, topic tags, a table of the result, "Show the SQL" (a `<details>` with the exact query), and "N row(s) · ran in X ms". `formatCell` shows money columns as ₸, dates as dates, and `null` as —.

**`companies.js`: the assignment's add and delete, from the browser side:**
- `fillLists()` loads industries and cities into the filter and the form.
- `checkForm()` applies **the same rules as `lib/validate.js`**, so mistakes are shown before anything is sent: founder names, email, phone `+77…`, 18+, company name, industry, city, tagline 10–80, description ≥ 50, stage, goal ≥ ₸1,000,000, valuation > goal, share 1–49%, minimum between ₸1,000 and the goal, use of funds ≥ 20.
- On submit: `Object.fromEntries(new FormData(form))` turns the form into an object (the inputs' `name`s are the server's field names), then `api('/api/admin/companies', { method: 'POST', body: data })`. On success: reset, a green message, and the list is reloaded. On 400/409: the server's message per field (with Darkhan's `showServerFieldErrors`).
- **Delete without a pop-up:** the first click changes the button to "Sure? Delete" for 4 seconds; the second click sends `DELETE`. A 409 shows "… has investments and cannot be deleted."
- The list: search (300 ms debounce) and industry filter, 25 per page, the columns company / city / owner / rounds / latest status / investors / raised / fees / Delete.

### 9.15 Rules from the assignment you follow everywhere

| Rule | Where you can show it |
|---|---|
| no `var`, only `const` / `let` | every file |
| `===`, never `==` | every file |
| no `onclick` in HTML, only `addEventListener` | every page |
| never `innerHTML` with user or database text | `el()` + `textContent` in `renderCompanyCard`, `renderAccount`, …; `innerHTML` only for our own templates and icons (`renderHeader`, `ICONS`) |
| `fetch` with `async/await` and `try/catch` | `api()`, `load()` in the marketplace |
| "Loading…", "Nothing found", error message | `marketplace.html` + `renderCards` + the `catch` in `load()` |
| SQL with placeholders only | `listCompanies` and every route |
| status codes | 200, 201, 204, 400, 401, 403, 404, 409, 500 |

---

## 10. Questions the teacher may ask you

**"Show me where the cards come from."**
`initMarketplace` → `load()` → `loadCompanies()` → `api()` → `fetch('/api/companies?…')`. On the server: `routes/companies.js` → `listCompanies` → SQL on the `company_cards` view → JSON. Back in the browser: `renderCards` → `renderCompanyCard`.

**"How does sorting work?"**
The `<select id="sort">` value (e.g. `raised_desc`) is sent as `?sort=raised_desc`. The server looks it up in `SORTS` and gets fixed SQL (`raised DESC, id`). Unknown values fall back to `recommended`. Visitor text never becomes SQL, which prevents SQL injection.

**"What is SQL injection and how do you prevent it?"**
It is when a visitor types SQL into a field and the server pastes it into its query. We never paste: values go into `params` and are referenced as `$1`, `$2`. PostgreSQL treats them as data, never as SQL.

**"What happens if the server is off?"**
`fetch` throws → `api()` throws `ApiError(t('error.network'))` → the page's `catch` shows a red notice instead of cards. If it is only slow, the "Waking up the server…" note appears after 5 seconds.

**"What status codes do your routes return?"**
`GET /api/companies` → 200. `POST /api/admin/companies` → 201, or 400 with field messages, or 401 without an admin token. `DELETE /api/admin/companies/:id` → 204, 404, or 409 if it has investments.

**"Why can't the admin delete a company with investments?"**
Investments are money records; deleting them would erase who owns what. The server answers 409, and even without that check the database refuses (`ON DELETE RESTRICT`).

**"Why is the header built in JavaScript?"**
It's the same on 13 pages and depends on the role and the language. Built once in `renderHeader`, it is changed in one place.

**"Why did you add a cache?"**
The free online database is slow (~8 s for the list). The server keeps an answer for 5 minutes, prepares the common ones in advance, and forgets all of them after any change, so the data is never out of date.

**"What does `COUNT(*) OVER ()` do?"**
It is a window function: it counts all rows that match the `WHERE` **before** `LIMIT` cuts the page. So one query gives both the 24 cards and the total "179 businesses".

**"What is a transaction and where do you use one?"**
`BEGIN … COMMIT`: several changes that succeed or fail together (`ROLLBACK`). Adding a company (founder + company + round), deleting a company (rounds + company), and `db:setup`.
