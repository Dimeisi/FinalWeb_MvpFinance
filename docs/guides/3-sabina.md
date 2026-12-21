# Sabina's guide: your code in ORTAQ

This guide explains **your part** of the project: what each piece does, how it works step by step, and how to show it at the defense. For the whole project (how the browser, server and database work together), read Anushervon's guide: [`1-anushervon-whole-project.md`](1-anushervon-whole-project.md), sections 1 to 6.

**Your files:**

| Part | Files |
|---|---|
| Website JavaScript | `js/sabina.js` |
| Server | `server/routes/watchlist.js` |
| Admin panel | `js/admin/investments.js` (the **Live investments** page) |
| HTML pages | `watchlist.html`, `admin/investments.html`, plus the header and footer (built by JavaScript on every page; your burger and ♡ counter live there) |
| CSS (in the shared file `css/styles.css`) | section **3** Buttons, **4** Header (burger, ♡ counter), **5** Footer, **16** the bar chart (`.bar-chart`, `.bar-row`, …), the ♡ button `.save-btn` in section 8, and `.toast` at the end of section 14 |

**Your graded features:**
- **R1: burger menu.** On a phone the menu hides behind a ☰ button; the button opens and closes it; clicking a link or pressing Escape closes it.
- **Favourites (watchlist).** The ♡ on every company card saves the company to your account in the database; the header shows how many you saved; `watchlist.html` lists them.
- Also yours: **the horizontal bar chart**, used on the home page, the portfolio, the dashboard and the admin overview.

---

## 1. Where your code sits

```
click ♡ on a card ──► createSaveButton → toggleWatch(id) ──► api('/api/watchlist/5', PUT or DELETE)
     (sabina.js)                                               │
                                                               ▼
                       routes/watchlist.js ──► INSERT INTO watchlist … / DELETE FROM watchlist …
                                                               │
     header ♡ number ◄── updateWatchCount() ◄──────────────────┘ (the answer is OK)
```

Every page loads the same five scripts in this order: `translations.js → anushervon.js → darkhan.js → sabina.js → assem.js`. Your file only **defines** functions. `assem.js` starts every page and calls two of yours on every page:

```js
setupBurger();     // the phone menu
loadWatchlist();   // which companies this investor saved
```

On `watchlist.html` (`<body data-page="watchlist">`) it also calls your `initWatchlistPage()`.

**Shared functions you use** (written by others):

| Function | From | What it does for you |
|---|---|---|
| `api(path, { method })` | anushervon.js | sends the request with `fetch` and the login token; throws an error with `.message` if it fails |
| `el(tag, class, text)` | anushervon.js | creates an element with safe `textContent` |
| `getRole()`, `currentPage()`, `requireUser('investor')`, `showNotice()` | anushervon.js | who is logged in, page name, "you must log in", messages |
| `ICONS` | anushervon.js | the icon list. You add `ICONS.menu` (☰) and `ICONS.close` (×) to it |
| `renderCompanyCard(company, onChange)` | anushervon.js | the card. **It calls your `createSaveButton`** to put the ♡ on the photo |
| `t('key')` | translations.js | text in English or Russian |

Other people use **your** functions:
- `createSaveButton`: on every company card (Anushervon's `renderCompanyCard`);
- `isWatched`, `toggleWatch`, `canWatch`: the "Save" button on the company page;
- `renderBarChart`: the home page (Asem), the portfolio (Anushervon), the dashboard (Darkhan) and the admin overview (Anushervon).

---

## 2. `js/sabina.js`, section by section

### 2.1 The burger menu (R1)

**The HTML** is created by Anushervon's `renderHeader()` on every page:

```html
<nav class="main-nav" id="main-nav">…links…</nav>
<button class="icon-btn burger" id="burger" aria-controls="main-nav" aria-expanded="false" aria-label="Menu">☰</button>
```

**The CSS** (section 4 of `css/styles.css`, yours):
- Normally `.burger { display: none; }`: on a computer you don't see the button, the menu is in the header.
- `@media (max-width: 860px)`: the button appears, and the menu is hidden (`display: none`) and positioned under the header (`position: absolute; top: var(--header-h)`).
- `.main-nav.open { display: block; }`: when the menu has the class `open`, it shows as a column of big links.

**So the JavaScript only has to add or remove the class `open`.** That is `setupBurger()`:

```js
function setMenu(open) {
  menu.classList.toggle('open', open);                    // show / hide (CSS does the rest)
  burger.setAttribute('aria-expanded', String(open));     // tell screen readers it is open
  burger.innerHTML = open ? ICONS.close : ICONS.menu;     // ☰ becomes ×
}
```

Three ways to use it:
1. **Click the button** → `setMenu(!isOpen)`. When it opens, the focus moves to the first link, so a keyboard user can continue.
2. **Click a link inside the menu** → it closes (one listener on the whole menu, `event.target.closest('a')`: *event delegation*).
3. **Press Escape** → it closes, and the focus goes back to the button.

`innerHTML` is allowed here because the icons are our own SVG text, never something a user typed.

### 2.2 Favourites (watchlist)

**Where they are saved:** in the database, table `watchlist` (one row = "this investor saved this company"). Because they are not in `localStorage`, they follow the account to any computer.

```sql
CREATE TABLE watchlist (
  user_id    INTEGER NOT NULL,   -- the investor
  user_role  TEXT    NOT NULL DEFAULT 'investor' CHECK (user_role = 'investor'),
  company_id INTEGER NOT NULL REFERENCES companies (id) ON DELETE CASCADE,
  added_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, company_id),          -- the same company can't be saved twice
  FOREIGN KEY (user_id, user_role) REFERENCES users (id, role) ON DELETE CASCADE
);
```

This is a **many-to-many** table: one investor saves many companies, and one company is saved by many investors. The pair `(user_id, user_role)` points to `users (id, role)`, so **only an investor** can have watchlist rows. The database itself forbids a business or admin from saving.

**The functions:**

| Function | What it does |
|---|---|
| `canWatch()` | Only investors have a watchlist. A **guest** who clicks ♡ is sent to `login.html?next=<this page>`, so after logging in they come back here. Returns `true` only for investors. |
| `watchedIds` | a `Set` of the saved company ids. A `Set` answers "is 5 in it?" instantly |
| `loadWatchlist()` | Runs on every page. Investors only: `GET /api/watchlist` → `watchedIds = new Set(ids)`, then updates the counter and fires a **`watchlistchange`** event, so every ♡ already on the page redraws itself (filled or empty). If it fails: an empty set, so the page still works |
| `isWatched(id)` | `watchedIds.has(id)` |
| `toggleWatch(id)` | already saved → `DELETE /api/watchlist/:id`; not saved → `PUT /api/watchlist/:id`. **Only after the server says OK** it changes `watchedIds` and the counter. Returns the new state |
| `updateWatchCount()` | the small number on the header ♡. Hidden when it is 0 |
| `showWatchError(message)` | a red message at the bottom of the screen (`.toast`) that disappears after 4 seconds. The card has no room for a message |

**`createSaveButton(company, onChange)`: the ♡ on every card**

```js
const button = el('button', 'save-btn');
button.innerHTML = ICONS.heart;                 // our own icon
if (getRole() === 'business') button.classList.add('hidden');   // businesses don't save

function refresh() {                             // filled or empty?
  const saved = isWatched(company.id);
  button.setAttribute('aria-pressed', String(saved));     // CSS fills the heart when "true"
  button.setAttribute('aria-label', `${t(saved ? 'card.unsave' : 'card.save')}: ${company.name}`);
}

button.addEventListener('click', async () => {
  if (!canWatch()) return;           // guest → login page
  button.disabled = true;            // no double click while waiting
  try {
    await toggleWatch(company.id);
    refresh();
    if (onChange) onChange();        // the watchlist page removes the card
  } catch (error) {
    showWatchError(error.message);   // e.g. the server stopped
  } finally {
    button.disabled = false;
  }
});
document.addEventListener('watchlistchange', refresh);
```

- `aria-pressed="true"` is both the accessible "on" state **and** the CSS hook: `.save-btn[aria-pressed="true"] svg` fills the heart.
- `aria-label` says "Save: Bilim Lab" or "Remove from watchlist: Bilim Lab", so a screen reader knows which card.

**`initWatchlistPage()`: `watchlist.html`**
1. `requireUser('investor')`: a guest goes to log in; a business sees "only for investors".
2. `GET /api/watchlist` → `companies` (full card data).
3. `renderWatchlist()` shows only the companies still in `watchedIds`, newest saved first. When the list is empty: "Nothing saved yet. Tap the heart on any company to keep it here." + a button to the marketplace.
4. Each card gets `onChange = renderWatchlist`: clicking ♡ on this page removes the company, and **the card disappears at once**.
5. It redraws on `languagechange`.

### 2.3 The bar chart

`renderBarChart(box, rows)` with `rows = [{ label, value, text }, …]`:

```js
const max = Math.max(...rows.map((row) => row.value), 1);   // the longest bar fills the track
// one row:  <div class="bar-row"> <span>Food</span> <span class="bar-track"><span class="bar-fill"></span></span> <strong>₸1.2B</strong> </div>
requestAnimationFrame(() => { fill.style.width = `${(row.value / max) * 100}%`; });
```

- Each bar's width is its value compared with the biggest (the biggest = 100%).
- **The animation:** the bar starts at `width: 0`, and the real width is set one frame later (`requestAnimationFrame`). Because CSS has `transition: width 0.9s`, the bar grows smoothly.
- It is made of plain HTML and CSS, with no chart library (the assignment forbids libraries).
- On phones (≤ 480 px, CSS section 18), the label goes **above** the bar, so long names aren't cut.

**Where it is used:** money per industry on the home page, money per industry in the portfolio, the biggest investors on the dashboard, and industry / region / status on the admin overview.

---

## 3. Your server code: `server/routes/watchlist.js`

All three routes use `investorOnly`: no token → **401**, a business or admin token → **403**.

| Route | What it does | SQL |
|---|---|---|
| `GET /api/watchlist` | the investor's saved companies: `ids` (for the ♡ everywhere) and `companies` (full cards for the watchlist page), newest first | `SELECT company_id FROM watchlist WHERE user_id = $1 …` and `… FROM watchlist w JOIN company_cards cc ON cc.id = w.company_id …` |
| `PUT /api/watchlist/:companyId` | save | `INSERT INTO watchlist (user_id, company_id) VALUES ($1, $2) ON CONFLICT DO NOTHING` |
| `DELETE /api/watchlist/:companyId` | remove | `DELETE FROM watchlist WHERE user_id = $1 AND company_id = $2` |

Things to know:
- **`req.user.id` comes from the token**, not from the browser, so nobody can change another person's watchlist.
- **`ON CONFLICT DO NOTHING`:** saving the same company twice is harmless (otherwise the primary key would refuse the duplicate with an error).
- **PUT and DELETE** fit "add / remove this exact thing": doing either twice gives the same result.
- `toId()` refuses ids like `abc` or `-3` → 404 "Company not found."
- `$1, $2` are **placeholders**: the values are sent separately from the SQL, so SQL injection is impossible.
- If a company is deleted, its watchlist rows go with it (`ON DELETE CASCADE`).

---

## 4. Your admin page: Live investments (`js/admin/investments.js`)

`admin/investments.html` shows the newest investments and how their latest payment attempt ended.

- `load()` → `GET /api/admin/investments?limit=60&status=…` → a table of 60 rows (built with the shared `latestTable` / `buildTable` from `js/admin/admin.js`): time, investor, company, amount, ORTAQ's fee, method, payment status and reference.
- **The status filter** (`#status`): all, success, pending, failed.
- **Auto refresh:** while the box "Refresh every 10 s" (`#auto`) is ticked, `load()` sets `setTimeout(load, 10000)` at the end, so the table reloads every 10 seconds. It starts with `clearTimeout(timer)`, so changing the filter never creates two timers. Unticking it stops the refresh.
- "Updated 14:32:05" shows when the data was last loaded.
- **The SQL** (`live_investments` in `database/queries/admin_queries.sql`) joins **five tables** (investments, users, funding_rounds, companies, payments), and uses a **correlated subquery** to pick each investment's **latest** payment attempt (`ORDER BY created_at DESC LIMIT 1`). The fee is shown only for successful payments (`CASE WHEN … THEN … END`).

To see it move: open the admin page in one window and invest + pay as `investor@ortaq.demo` in another. Within 10 seconds the new row appears at the top.

---

## 5. Your HTML and CSS

**`watchlist.html`**: the same `<head>` as every page, `<body data-page="watchlist">`, a page title (`data-i18n="watch.title"`), and an empty `<div class="card-grid" id="cards">` that your JavaScript fills.

**The header and footer** aren't written in any HTML file: Anushervon's `renderHeader()` / `renderFooter()` build them on every page. Your parts inside are the burger button `#burger`, the menu `#main-nav` and the counter `#watch-count`.

**Your CSS** (in the shared `css/styles.css`; nobody owns the whole file):
- **3. Buttons:** `.btn` (pill shape), `.btn-primary` (black), `.btn-outline`, `.btn-light`, `.btn-lg`, `.link-btn`, and the `:hover` and `:disabled` states.
- **4. Header:** the sticky header, logo, menu links (`aria-current="page"` makes the current page's link bold on a grey background), `.icon-btn`, `.watch-count` (the small green number), the account area, **`.burger` and the phone menu**, and the narrow-phone fix (below 400 px and 340 px the logo and buttons get smaller; this was the Midterm feedback).
- **5. Footer.**
- **8. (part) the ♡ button:** `.save-btn` (a round white button on the photo), `:hover`, `[aria-pressed="true"]` (filled red heart).
- **14. (end) `.toast`:** the message fixed at the bottom of the screen.
- **16. (part) the bar chart:** `.bar-chart`, `.bar-row`, `.bar-track`, `.bar-fill` (with `transition: width 0.9s`), `.chart-panel`.
- In **18. Phones:** the bar-row label above the bar (≤ 480 px), the 40 px ♡ button, and the 40–44 px header buttons.

---

## 6. How to show your part at the defense

1. **R1:** make the browser narrow (DevTools → phone, 375 px). The menu disappears and ☰ appears. Click it: the menu opens and ☰ becomes ×. Click a link: it closes. Open it again and press **Escape**: it closes. In DevTools → Elements, show `aria-expanded` changing from `false` to `true` and the class `open` on `#main-nav`.
2. **Favourites as a guest:** click ♡ on a card while logged out → you are sent to the login page.
3. **Favourites as an investor:** log in as `investor@ortaq.demo` (password `demo12345`) → click ♡ on three cards. They fill, and the header counter shows 3. In DevTools → Network: `PUT /api/watchlist/12`, 200.
4. **It is in the database:** reload the page, or log in on another browser: the hearts are still filled.
5. **The watchlist page:** click the header ♡ → the three companies. Click ♡ on one: it disappears from the list, and the counter becomes 2.
6. **The bar chart:** the home page, "Money raised by industry": the bars grow when the page opens.
7. **Admin:** log in as `sabina@ortaq.kz` (password `demo12345`) → Admin → **Live investments**. Change the status filter; leave "Refresh every 10 s" on.

---

## 7. Questions the teacher may ask you

**"How does the burger open the menu?"**
The JavaScript only adds the class `open` to `#main-nav` (`classList.toggle`). The CSS media query hides the menu on narrow screens and shows it when it has `open`.

**"What is `aria-expanded` for?"**
It tells screen readers whether the menu is open. We change it together with the class.

**"Why are favourites in the database and not in localStorage?"**
localStorage is only in one browser on one computer. In the database, the saved companies follow the investor's account everywhere, and the admin can see what people save (the SQL insight "watched but never invested").

**"Why a `Set`?"**
To check "is this company saved?" for every card on the page. `Set.has(id)` is instant and can't contain duplicates.

**"What happens if you click ♡ twice quickly?"**
The button is `disabled` while the request is running, so the second click does nothing. On the server, `ON CONFLICT DO NOTHING` makes a double save harmless anyway.

**"Why does the ♡ change only after the server answers?"**
So the screen never shows "saved" when the server failed. If it fails, the heart stays as it was and a message appears for 4 seconds.

**"Why PUT and DELETE, not POST?"**
PUT means "make sure this company is saved" and DELETE means "make sure it isn't". Repeating either gives the same result.

**"What is a many-to-many table?"**
The watchlist links two tables: many investors to many companies. Each row is one pair; the primary key is the pair, so it can't repeat.

---

## 8. Your commits

The team worked on Anushervon's laptop, so your code so far was committed under his name (the README explains this). If you make more improvements in **your** files (the list at the top), you can commit them from your own computer with your own name:

```bash
git checkout main && git pull
git checkout -b sabina/final
# … edit your files, test at http://localhost:3000 …
git add js/sabina.js watchlist.html          # only the files you changed
git commit -m "Explain what you changed in one line"
git push -u origin sabina/final
```

Then open a pull request on GitHub and ask Darkhan or Anushervon to merge it. Ideas for real improvements in your area:
- a short "Saved" / "Removed" message after clicking ♡;
- a sort or a count ("3 saved businesses") on the watchlist page;
- closing the burger menu when you click outside it.
