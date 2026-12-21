# ORTAQ — equity marketplace for Kazakhstan's small businesses

**ORTAQ** (Kazakh *ортақ*, "shared") is a website where Kazakhstan's small businesses raise money by selling a small share of the company, and ordinary people buy that share online from ₸25,000. A visitor browses the marketplace, opens a company, uses the equity calculator, signs up as an investor or a business, invests, pays with a demo bank and downloads an ownership certificate (PDF). Businesses apply for a funding round and follow it on their dashboard. Admins add and remove companies, review rounds and see every registration. Everything is stored in a PostgreSQL database and served by a Node.js + Express server. It is a university project for *Fundamentals of Web Technologies (CSS 2001)*: all companies and people are fictional, payments are simulated, and certificates are not legal documents.

**Stack:** HTML, CSS and vanilla JavaScript (no frameworks or libraries) · Node.js 22 + Express 5 · PostgreSQL 18 · English and Russian.

![ER diagram](docs/er-diagram.svg)

---

## 1. Team and who did what

Team: **Anushervon Zoirov, Darkhan Narbayev, Sabina Asylbek, Asem Seydaly.** Each member owns one JavaScript file named after them (two Midterm 2 features each), one part of the server and one page of the admin panel.

| Member | Website (`js/…`) | Server (`server/…`) | Admin panel (`js/admin/…`) |
|---|---|---|---|
| **Anushervon Zoirov** | `anushervon.js`: **R3** company cards loaded from the server with search and filters, **Sort**; plus talking to the server (`api()`), header and footer, the company, portfolio and raise pages | `app.js`, `db.js`, `routes/companies.js`, `routes/admin.js` (add and delete a company) | `admin.js` (frame), overview, SQL insights, **companies** (add + delete) |
| **Darkhan Narbayev** | `darkhan.js`: **R4** registration form (checked in the browser, then sent with `fetch`), **equity calculator**; plus log in, new listing, dashboard, invest, payment, profile | `routes/auth.js` (registration = the form that saves), `routes/investments.js`, `lib/validate.js` | **registrations** (visitor submissions) |
| **Sabina Asylbek** | `sabina.js`: **R1** burger menu, **favourites** (watchlist with a counter in the header); plus the bar chart | `routes/watchlist.js` | live investments |
| **Asem Seydaly** | `assem.js`: **R2** dark / light theme, **tabs** and **FAQ accordion**; plus scroll animations, EN / RU switch, home page, and the start of every page | `routes/lookups.js` | funding rounds (approve / reject) |

Shared: `js/translations.js` (English and Russian text), `css/styles.css`, `css/admin.css`, the database files in `database/`.

**About the commit history.** Almost every commit is under Anushervon Zoirov's name. That is because the team worked together on Anushervon's laptop, so every member's code was committed from there, under his git account. The table above, not the commit author, shows who wrote which part. Darkhan's own GitHub account (`Dimeisi`) appears too: he created the repository, added the logo and made the "v2" design update, and he merged the pull requests.

## 2. Fixes from the Midterm feedback

| Feedback (what was wrong) | What we changed | File(s) |
|---|---|---|
| On a phone narrower than usual (about 320–360 px) the site became unreadable | The header did not fit: the menu button was pushed off the screen, so the phone zoomed the whole page out and the text became tiny. Below 400 px the header now uses a smaller logo, smaller buttons and less padding; below 340 px only the logo mark is shown. Every page was checked at 320, 360 and 375 px: no sideways scrolling. | `css/styles.css` (section 4), `js/anushervon.js` (`renderHeader`) |
| The phone version should be better | Every button, chip, tab and tick box is now at least 40 px high, so it is easy to hit with a thumb. Company cards have a lower photo, so more of the list fits on a screen. Number tiles (portfolio, dashboard) sit two per row, Status and Sort sit side by side, bar charts put the name above the bar so long names are not cut, wide tables turn into one card per row, and the admin chart spaces its month labels so they never overlap. Checked on every page at 320, 360 and 375 px, in English and Russian, light and dark. | `css/styles.css` (section 18), `css/admin.css` (Phones), `js/admin/admin.js` (`columnChart`) |

## 3. How to run it on a new computer

You need **Node.js 22 or newer** and **PostgreSQL** (tested with 18).

1. **Download the project** and open a terminal in its folder.
2. **Create an empty database** called `ortaq` (once). In pgAdmin: right-click *Databases → Create → Database…*, name `ortaq`. Or in the terminal (on macOS with the PostgreSQL installer):
   ```bash
   /Library/PostgreSQL/18/bin/createdb -U postgres -h localhost ortaq
   ```
3. **Create the settings file** (once): copy `server/.env.example` to `server/.env`. In `server/.env` replace `YOUR_PASSWORD` with your PostgreSQL password and `JWT_SECRET` with any long random text. `.env` is in `.gitignore`, so the password never reaches GitHub.
4. **Install, build the database, start:**
   ```bash
   cd server
   npm install
   npm run db:setup     # runs database/schema.sql, then database/seed.sql (~15 s, deletes old data!)
   npm start
   ```
5. Open **http://localhost:3000**. The admin panel is at **http://localhost:3000/admin/** (it is not in the public menu).

**Demo accounts** (every password is `demo12345`):

| Role | Email |
|---|---|
| Admin | `anushervon@ortaq.kz`, `darkhan@ortaq.kz`, `sabina@ortaq.kz`, `assem@ortaq.kz` |
| Investor | `investor@ortaq.demo` |
| Business (owns Bilim Lab) | `business@ortaq.demo` |

Data stays in the database, so it is still there after `npm start` is stopped and started again. Only `npm run db:setup` resets it.

To rebuild `database/seed.sql` from the generator (the same result every time): `npm run db:generate` in `server/`.

**Speed.** The company list adds up ~29,000 investments, which takes seconds on a free hosted database. The server therefore remembers answers for 5 minutes (`server/lib/cache.js`), prepares the home page and marketplace lists when it starts, and forgets everything after any change (POST, PUT, DELETE), so new data still shows at once. On a hosted database, run `npm run db:analyze` once after loading data (it keeps the data, only updates PostgreSQL's statistics); `db:setup` does this by itself.

## 4. API

Every route answers with JSON and a status code. Every `POST` checks the data again on the server and answers `400` with a message (`{ "error": "...", "fields": { ... } }`) when a field is missing or wrong. Server errors are written to the terminal with `console.error`; the visitor gets `500` with a short message.

**The five routes from the assignment** (cards = companies, visitor submissions = registrations):

| Method | Route | What it does | Answer |
|---|---|---|---|
| `GET` | `/api/companies` | all company cards (with `?q=` search, `industry`, `status`, `sort`, `limit`, `offset`) | `200` + `{ companies, total }` |
| `POST` | `/api/admin/companies` | adds a company: the founder's account, the company and its first round (admin page) | `201` / `400` |
| `DELETE` | `/api/admin/companies/:id` | deletes a company nobody has invested in (admin page) | `204` / `404` / `409` if it has investments |
| `POST` | `/api/auth/register` | saves what a visitor sent with the registration form | `201` / `400` / `409` email or phone taken |
| `GET` | `/api/admin/users` | returns the registrations, newest first (admin page) | `200` + `{ users, total }` |

The admin routes need an admin login (`Authorization: Bearer <token>`); without it they answer `401`.

**All other routes:**

| Method | Route | What it does |
|---|---|---|
| `POST` | `/api/auth/login` | log in, returns a token |
| `GET` / `PUT` | `/api/auth/me` | read / change your own details |
| `PUT` | `/api/auth/password` | change your password |
| `GET` | `/api/lookups` | industries, cities, stages, payment methods for forms |
| `GET` | `/api/stats` | numbers for the home page |
| `GET` | `/api/companies/:id` | one company with its rounds |
| `POST` | `/api/companies` | a business creates its company and first round |
| `PUT` | `/api/companies/mine` | a business edits its company |
| `POST` | `/api/companies/mine/rounds` | a business starts its next round |
| `GET` | `/api/dashboard` | the business dashboard |
| `POST` | `/api/investments` | an investor chooses an amount |
| `GET` | `/api/payments/:reference` | one payment (demo bank page) |
| `POST` | `/api/payments/:reference/confirm` | pay or cancel |
| `POST` | `/api/investments/:id/retry` | try a failed payment again |
| `GET` | `/api/investments` | the investor's portfolio |
| `GET` | `/api/investments/:id/certificate` | the PDF certificate |
| `GET` / `PUT` / `DELETE` | `/api/watchlist`, `/api/watchlist/:companyId` | saved companies |
| `GET` / `POST` | `/api/admin/overview`, `/rounds`, `/rounds/:id`, `/rounds/:id/approve`, `/rounds/:id/reject`, `/investments`, `/users/:id`, `/users/:id/active`, `/insights`, `/lookups` | the rest of the admin panel |

Every query with outside data uses placeholders (`$1`, `$2`, …); visitor input is never glued into SQL text.

## 5. The database

`database/schema.sql` creates everything (tables, indexes, views, triggers); `database/seed.sql` fills it with the fixed lists and two years of realistic sample data (1,100 companies, 2,604 users, ~29,000 investments). The full explanation of every decision is in [docs/database-design.md](docs/database-design.md).

### The two main tables

**`companies`** — one row per company card on the marketplace

| Field | Type | Rules |
|---|---|---|
| `id` | `SERIAL` | primary key |
| `owner_id` | `INTEGER` | the founder's account; one company per owner; only a business account (foreign key to `users`) |
| `name` | `TEXT` | not null, at least 2 characters |
| `industry` | `TEXT` | not null, one of the `industries` table |
| `city_id` | `INTEGER` | not null, one of the `cities` table |
| `tagline` | `TEXT` | not null, 10–80 characters |
| `description` | `TEXT` | not null, at least 50 characters |
| `founded_year` | `SMALLINT` | 1990 or later, not in the future |
| `employees` | `INTEGER` | 1 to 100,000 |
| `featured` | `BOOLEAN` | shown first on the marketplace |
| `created_at` | `TIMESTAMPTZ` | when it was added |

The money terms (goal, valuation, minimum investment, dates, status) live in **`funding_rounds`**, because one company can raise several times.

**`users`** — one row per registration (what visitors send with the form)

| Field | Type | Rules |
|---|---|---|
| `id` | `SERIAL` | primary key |
| `role` | `TEXT` | `investor`, `business` or `admin` (from the `roles` table) |
| `first_name`, `last_name` | `TEXT` | not null, at least 2 characters |
| `middle_name` | `TEXT` | optional |
| `email` | `TEXT` | not null, unique, must look like an email |
| `phone` | `TEXT` | not null, unique, `+77` and 9 digits |
| `birth_date` | `DATE` | not null, 18 or older |
| `city_id` | `INTEGER` | optional, from `cities` |
| `referred_by` | `INTEGER` | who invited this user (another user) |
| `password_hash` | `TEXT` | bcrypt hash, never the password itself |
| `is_active` | `BOOLEAN` | admins can deactivate an account |
| `created_at` | `TIMESTAMPTZ` | when they signed up |

### All 16 tables

- **Lists:** `roles`, `regions`, `cities`, `industries`, `company_stages`, `round_statuses`, `payment_statuses`, `payment_methods`
- **People and companies:** `users`, `companies`, `funding_rounds`, `round_status_history`, `watchlist`
- **Money:** `investments`, `payments`, `certificates`

Plus 4 views that calculate every derived number (amount raised, investors, equity, the 5% fee) and 5 triggers that protect rules spanning several tables (no overfunding, mark a round funded, issue the certificate, keep the status history).

## Project structure

```
index.html, marketplace.html, …   the 13 website pages
admin/                            the 6 admin panel pages (not in the public menu)
css/                              styles.css (site), admin.css (admin panel)
js/                               translations.js (EN/RU), theme-boot.js, one file per member; js/admin/ for the admin panel
images/                           favicon.svg and photos/ (two photos per industry, page photos; WebP)
server/                           app.js (starts everything), db.js, routes/, lib/, middleware/, certificate/
database/                         schema.sql, seed.sql, queries/admin_queries.sql, generator/
docs/                             presentation.pdf (pitch slides) and its source presentation.html,
                                  database-design.md, er-diagram.svg,
                                  guides/ (how the project works, and one guide per member)
render.yaml                       settings for the optional online copy on Render
```

The site is designed for the defense on `localhost`. The online copy (optional) is the same code: GitHub Pages shows the pages and they call the server on Render (`RENDER_URL` in `js/anushervon.js`).
