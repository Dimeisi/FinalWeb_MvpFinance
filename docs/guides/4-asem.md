# Asem's guide: your code in ORTAQ

This guide explains **your part** of the project: what each piece does, how it works step by step, and how to show it at the defense. For the whole project (how the browser, server and database work together), read Anushervon's guide: [`1-anushervon-whole-project.md`](1-anushervon-whole-project.md), sections 1 to 6.

(The code files spell your name `assem`, e.g. `js/assem.js` and `assem@ortaq.kz`.)

**Your files:**

| Part | Files |
|---|---|
| Website JavaScript | `js/assem.js` (and the small `js/theme-boot.js`, which belongs to your theme) |
| Server | `server/routes/lookups.js` |
| Admin panel | `js/admin/rounds.js` (the **Funding rounds** page: approve / reject) |
| HTML pages | `index.html` (home), `raise.html` (the page for businesses), `admin/rounds.html` |
| CSS (in the shared file `css/styles.css`) | section **1** Colours (light **and dark**), **2** Base, **6** Page sections (hero, bands), **14** FAQ accordion, **15** Scroll animations, the tabs (`.tabs`, `.tab`) in section 10, and the home / raise page parts in section 16 (`.feature`, `.plan-result`, `.compare`, `.check-list`) |

**Your graded features:**
- **R2: dark / light theme.** A button switches the theme; the choice is saved in `localStorage`, so every page and every reload remembers it.
- **Tabs** (company page: Overview / Terms / Risks) and the **FAQ accordion** (home and raise pages).
- Also yours: the **scroll animations**, the **EN / RU language button**, the **home page**, and **the start of every page**: your file is the one that switches everything on.

---

## 1. Your file starts every page

This is the most important thing to understand about your file. Every page loads five scripts **in this order**, all with `defer` ("run after the HTML is read, in order"):

```
translations.js → anushervon.js → darkhan.js → sabina.js → assem.js
```

The first four only **define** functions. **`assem.js` is last, so it can use all of them**, and it starts the page:

```js
// js/assem.js, section 5
document.addEventListener('DOMContentLoaded', () => {
  renderHeader(); renderFooter(); renderAccount();   // Anushervon: header, footer, account box
  applyRoleVisibility(); translatePage();            // role-only parts; EN or RU text
  setupBurger();                                     // Sabina: phone menu
  setupTheme(); setupLanguage();                     // YOU: theme button, EN/RU button
  setupTabs(); setupFaq(); setupReveal();            // YOU: tabs, FAQ, animations
  loadWatchlist();                                   // Sabina: saved companies

  const start = PAGE_STARTS[document.body.dataset.page];
  if (start) start();                                // the page's own code
});
```

- **`DOMContentLoaded`** fires when the whole HTML has been read. Only then do the elements (`#theme-toggle`, `.faq-item`, …) exist.
- **`PAGE_STARTS`** is a map from page name to function. Every page says its name in `<body data-page="…">`, so `<body data-page="home">` → `initHomePage()`, `<body data-page="marketplace">` → `initMarketplace()`, and so on for all 13 pages. A page without an entry just gets the header and footer.
- `setupTabs()` and `setupFaq()` run on every page, but they do nothing where there are no tabs or FAQ items (`querySelectorAll` finds nothing).
- At the end there is one more listener: when the language changes, redraw the menu and the account box (`renderNav`, `renderAccount`), because JavaScript built them.

**Shared functions you use** (written by others):

| Function | From | What it does for you |
|---|---|---|
| `api(path)` | anushervon.js | sends the request with `fetch`; throws an error with `.message` |
| `loadCompanies(params)`, `renderCompanyCard(c)` | anushervon.js | the "Raising now" cards on the home page |
| `el()`, `showNotice()`, `moneyShort()`, `locale()`, `ICONS` | anushervon.js | helpers |
| `renderBarChart(box, rows)` | sabina.js | the industry chart on the home page |
| `t()`, `getLanguage()`, `setLanguage()`, `translatePage()` | translations.js | the languages |

---

## 2. `js/assem.js`, section by section

### 2.1 Dark / light theme (R2)

**How the colours work (CSS section 1, yours).** All colours are **CSS variables**:

```css
:root { --bg: #F6F3ED; --surface: #FFFFFF; --text: #1A1C1A; … }      /* light (default) */
.dark { --bg: #111310; --surface: #1A1C19; --text: #ECE8DF; … }      /* dark */
```

Every other rule uses the variables (`background: var(--bg)`). So **switching the theme is one class**: when `dark` is on the page, every variable changes, and the whole site changes with it. No rule has to be written twice.

**The JavaScript:**

```js
const THEME_KEY = 'ortaq-theme';

function applyTheme(theme) {
  document.documentElement.classList.toggle('dark', theme === 'dark');   // <html>
  document.body.classList.toggle('dark', theme === 'dark');              // <body>
  button.innerHTML = theme === 'dark' ? ICONS.sun : ICONS.moon;          // our own icons
}

function setupTheme() {
  applyTheme(localStorage.getItem(THEME_KEY) || 'light');                // 1. the saved choice
  button.addEventListener('click', () => {
    const next = document.body.classList.contains('dark') ? 'light' : 'dark';
    localStorage.setItem(THEME_KEY, next);                               // 2. save it
    applyTheme(next);                                                    // 3. apply it
  });
}
```

1. When the page opens, it reads the saved theme (`'dark'` or `'light'`; nothing saved means light).
2. On click: the opposite theme, saved in `localStorage`, then applied.
3. The button shows a moon in light mode ("switch to dark") and a sun in dark mode.

**`localStorage`** keeps text in the browser even after it is closed, separately for each website. That is why the next page and the next visit are dark too.

**`js/theme-boot.js` (10 lines, loaded WITHOUT `defer`, in `<head>`)** prevents the white flash. `assem.js` runs only after the whole page is read, so for a moment a dark-mode visitor would see a white page. `theme-boot.js` runs **before anything is drawn** and adds `dark` to `<html>` at once. That is why `applyTheme` sets the class on both `<html>` and `<body>`. The `try/catch` keeps the page working if the browser blocks storage.

`html.dark, body.dark { color-scheme: dark; }` (section 2) also makes the browser's own parts dark: date pickers, select lists and scrollbars.

### 2.2 Tabs: company page

**The HTML** (`company.html`):
```html
<div class="tabs" role="tablist">
  <button class="tab" role="tab" aria-controls="panel-overview" aria-selected="true">Overview</button>
  <button class="tab" role="tab" aria-controls="panel-terms"    aria-selected="false">Terms</button>
  <button class="tab" role="tab" aria-controls="panel-risks"    aria-selected="false">Risks</button>
</div>
<section class="tab-panel"        id="panel-overview" role="tabpanel">…</section>
<section class="tab-panel hidden" id="panel-terms"    role="tabpanel">…</section>
<section class="tab-panel hidden" id="panel-risks"    role="tabpanel">…</section>
```

**The JavaScript, `setupTabs()`:**
```js
tabs.forEach((tab) => {
  tab.addEventListener('click', () => {
    tabs.forEach((other) => {
      const selected = other === tab;
      other.setAttribute('aria-selected', String(selected));        // this one is selected
      document.getElementById(other.getAttribute('aria-controls'))   // its panel…
        .classList.toggle('hidden', !selected);                      // …shown, the others hidden
    });
  });
});
```
Each button **says which panel it controls** (`aria-controls`), so the code needs no list of panels: it reads the id from the button. `aria-selected` tells screen readers which tab is open; CSS uses it too (`.tab[aria-selected="true"]` gets the dark underline).

### 2.3 FAQ accordion: home and raise pages

**The HTML:**
```html
<div class="faq-item">
  <button class="faq-question" aria-expanded="false"><span>How do I make money?</span></button>
  <div class="faq-answer"><div><p>When the company grows, your share is worth more.</p></div></div>
</div>
```

**`setupFaq()`** opens **one answer at a time**:
```js
function openFaqItem(itemToOpen) {
  faqItems.forEach((item) => {
    const open = item === itemToOpen && !item.classList.contains('open');   // the clicked one toggles; all others close
    item.classList.toggle('open', open);
    item.querySelector('.faq-question').setAttribute('aria-expanded', String(open));
    item.querySelector('.faq-answer').inert = !open;   // a closed answer is skipped by keyboard and screen readers
  });
}
```
- Click a closed question: it opens and every other one closes.
- Click the open question again: it closes.
- **`inert`**: a closed answer is still in the page (only squeezed to 0 height), so without `inert` a screen reader would read it and Tab could reach it. `inert = true` hides it from both.

**The opening animation is pure CSS (section 14, yours):**
- `.faq-answer { display: grid; grid-template-rows: 0fr; transition: grid-template-rows 0.4s; }`. The `0fr` row has 0 height.
- `.faq-item.open .faq-answer { grid-template-rows: 1fr; }`. The `1fr` row is as tall as the text, so the answer **slides open smoothly**, whatever its length.
- The `+` after the question (`::after`) turns 45° into `×` when open.

### 2.4 Scroll animations

`setupReveal()`, only on the home and raise pages (forms and tables appear at once):
1. Each section `main .band` gets the class `reveal`: CSS makes it invisible and 24 px lower (`opacity: 0; transform: translateY(24px)`).
2. An **`IntersectionObserver`** watches them. It is a browser tool that says "this element is now on the screen", without checking on every scroll.
3. When at least 12% of a section is visible (`threshold: 0.12`), it gets the class `visible`. CSS moves it into place with a 0.6 s transition. Then `observer.unobserve(…)`, so it animates **only once**.

CSS section 15 also makes company cards fade in one after another (`animation-delay` 0.06 s, 0.12 s, …). For visitors whose computer asks for less motion (`prefers-reduced-motion: reduce`), every animation is switched off.

### 2.5 The language button (EN / RU)

`setupLanguage()`: a click switches `en` ↔ `ru`:
1. `setLanguage(lang)` (translations.js) saves it in `localStorage` (`ortaq-lang`) and calls `translatePage()`. That function replaces the text of every element with `data-i18n="key"`, and also placeholders (`data-i18n-placeholder`) and photo descriptions (`data-i18n-alt`).
2. The button's own text and label change.
3. **`document.dispatchEvent(new Event('languagechange'))`**: a custom event. Text drawn by JavaScript (cards, tables, the menu) isn't marked with `data-i18n`, so every page listens for this event and draws itself again. This is how all four members' pages switch language together **without reloading**.

### 2.6 The home page: `initHomePage()`

It loads two things **at the same time** (`Promise.all`):

| What | Request | Shown as |
|---|---|---|
| platform numbers | `GET /api/stats` | "Companies raising now", "Investments made", "Raised on ORTAQ" (`#stat-raising`, `#stat-investors`, `#stat-raised`), and **money raised per industry** (the top 6) as a bar chart in `#industry-chart` |
| "Raising now" | `loadCompanies({ status: 'raising', sort: 'progress_desc', limit: 3 })` | the 3 open rounds **closest to their goal**, as cards in `#featured` |

- Until the answers arrive, the numbers show "—" and the cards box shows "Loading…" and 3 grey placeholder cards (CSS section 19).
- If the server doesn't answer, the `catch` shows the error in `#featured` instead of "Loading…" forever.
- On `languagechange`: redraw the numbers (Russian writes `1 234` where English writes `1,234`) and the cards.

**The hero search** (top of the home page) needs no JavaScript. It is a plain HTML form, `<form action="marketplace.html" method="get">` with `name="q"` and `name="industry"`. Submitting it opens `marketplace.html?q=bakery&industry=food`, and the marketplace reads those values.

---

## 3. Your server code: `server/routes/lookups.js`

`GET /api/lookups` returns the **lists** that forms and filters need, from the lookup tables:

```js
const [industries, cities, stages, methods] = await Promise.all([      // 4 queries at once
  pool.query('SELECT code, name_en, name_ru FROM industries ORDER BY name_en'),
  pool.query(`SELECT ci.id, ci.name_en, ci.name_ru, r.name_en AS region
              FROM cities ci JOIN regions r ON r.id = ci.region_id ORDER BY ci.name_en`),
  pool.query('SELECT code, name FROM company_stages'),
  pool.query('SELECT code, name FROM payment_methods'),
]);
res.json({ industries, cities, stages, payment_methods });
```

- **Why the lists come from the database:** the city a user picks is saved as `city_id`, a **foreign key** to `cities`. If the form had its own list typed into the HTML, it could offer a city the database doesn't know. Reading the list from the same table makes them always match.
- `Promise.all` runs the four queries **in parallel**, which is faster than one after another.
- The cities `JOIN` their region (`cities.region_id → regions.id`).
- No login is needed: these lists are public.
- **Who uses it:** registration and profile (city), the business listing form (city), the admin "Add a company" form (industries, cities). In the browser, Anushervon's `loadLookups()` asks for it **once per page** and keeps the answer.

---

## 4. Your admin page: Funding rounds (`js/admin/rounds.js`)

This is where an admin **approves** a business's round, so it appears on the marketplace.

**The list:**
- **Status tabs** (`ROUND_TABS`): *Waiting for review* (opens first), Raising, Goal reached, Goal not reached, Rejected, All.
- **Search** by company (300 ms after typing), 25 per page with the shared pager.
- `GET /api/admin/rounds?status=&q=&limit=25&offset=` → `{ rounds, total }`.
- **The columns change with the tab.** A round under review has no money yet, so it shows what the admin has to judge: **valuation and equity offered**. The other tabs show raised, progress and investors.

**The detail drawer:** click a row (or press Enter) → `GET /api/admin/rounds/:id` → `{ round, history, investors }`:
- the round's facts;
- **Approve** and **Reject** buttons (only for rounds under review);
- the **status history** (every change, written by database trigger **T5**);
- the round's investors.

**Approve / Reject:**
- **Approve** → `POST /api/admin/rounds/:id/approve`. The SQL (`approve_round`):
  ```sql
  UPDATE funding_rounds
  SET status = 'raising', reviewed_by = $2, reviewed_at = now(),
      closes_at = CURRENT_DATE + (closes_at - opens_at),   -- the round keeps its length…
      opens_at  = CURRENT_DATE                               -- …but starts today
  WHERE id = $1 AND status = 'under_review'
  RETURNING id;
  ```
  `AND status = 'under_review'` means it only works on rounds waiting for review. If nothing changed (it was already approved), the route answers **400**.
- **Reject** asks first: the first click changes the button to "Sure? Reject" for 4 seconds; the second click rejects. There's no browser pop-up.
- After either one: a green message, the list reloads, and the sidebar badge (the number waiting) updates.

**"Close expired rounds"** button → `POST /api/admin/rounds/close-expired`. This is **one UPDATE that changes many rows**: every raising round past its deadline becomes `closed`. Trigger T5 logs each change. It answers how many were closed.

To see the whole flow: log in as `business@ortaq.demo` (Darkhan's listing page) and apply for a round → it appears in *Waiting for review* → approve it → it is on the marketplace. The business's dashboard updates by itself within 20 seconds.

---

## 5. Your HTML and CSS

**`index.html` (home)**, top to bottom. Each `<section class="band">` is one part of the page, and the scroll animation works on these:
1. the photo hero with the headline, **the search form** and the numbers row (`#stat-…`);
2. "Raising now" (`#featured`);
3. "Money raised by industry" (`#industry-chart`);
4. "How it works" (`id="how"`, so the menu link `index.html#how` jumps here);
5. a call to action shown only to guests (`data-for="guest"`);
6. the FAQ (`id="faq"`).

Every text has `data-i18n="key"`, so it can be translated.

**`raise.html`** has the same structure, for business owners: the photo hero, the "Plan your round" calculator (`id="plan"`; its JavaScript, `initRaisePage`, is in Anushervon's file), "Bank loan or ORTAQ?" (`.compare` table), how raising money works, "Funded on ORTAQ" (cards in `#funded`), who can raise + fees (`.check-list`, `.fee-table`), and the FAQ.

**Your CSS** (in the shared `css/styles.css`; nobody owns the whole file):
- **1. Colours and sizes:** every colour variable for light (`:root`) and dark (`.dark`). **This is the heart of R2.**
- **2. Base:** background, Inter font, headings (`h1 em` uses Instrument Serif for one word), links, the green focus ring (`:focus-visible`), `.container`, `.hidden`, `.visually-hidden`.
- **6. Page sections:** `.band`, `.band-soft`, the photo hero (`.photo-hero`), the hero search, `.hero-stats`, `.trust-row`, `.promises`.
- **10. (part) tabs:** `.tabs`, `.tab`, `.tab[aria-selected="true"]`.
- **14. FAQ accordion:** `.faq-item`, `.faq-question` with the `+`, the `0fr → 1fr` slide, `.fee-table`.
- **15. Scroll animations:** `.reveal`, `.visible`, the card fade-in, `prefers-reduced-motion`.
- **16. (part) home and raise pages:** `.feature` ("How it works" on the home page), `.share-example`, `.plan-result`, `.compare`, `.check-list`.

---

## 6. How to show your part at the defense

1. **R2:** click the moon in the header → the whole site turns dark and the icon becomes a sun. Go to another page: still dark. Reload: still dark. In DevTools → Application → Local Storage, show `ortaq-theme: "dark"`. In Elements, show the class `dark` on `<html>` and `<body>`.
2. **Variables:** in DevTools → Elements, select `<body>` and show in Styles that `--bg` changes when `.dark` is added.
3. **Tabs:** open any company → click Terms / Risks. One panel at a time; show `aria-selected` changing.
4. **FAQ:** the home page, bottom → click a question: it slides open, `+` becomes `×`. Click another: the first closes. Show `aria-expanded`.
5. **Language:** click RU → the whole page (including the cards and numbers) is in Russian **without reloading**.
6. **Scroll animation:** reload the home page and scroll slowly: the sections slide up into place.
7. **Admin:** log in as `assem@ortaq.kz` (password `demo12345`) → Admin → **Funding rounds** → *Waiting for review* → open a round → **Approve** → it moves to *Raising* and appears on the marketplace.

---

## 7. Questions the teacher may ask you

**"How does the theme switch work?"**
All colours are CSS variables. `.dark` gives them different values. The button adds or removes the class `dark` and saves `"dark"` or `"light"` in `localStorage`.

**"Why is the theme still dark on the next page?"**
`localStorage` keeps the choice. Every page reads it when it starts (`setupTheme`), and `theme-boot.js` reads it even before the page is drawn, so there is no white flash.

**"Why does `theme-boot.js` not have `defer`?"**
Because it must run **before** the page is drawn. `defer` scripts run after.

**"How do the tabs know which panel to show?"**
Each tab button has `aria-controls="panel-…"` with its panel's id. The code reads it, shows that panel and hides the others.

**"What is `aria-expanded` / `aria-selected` / `inert` for?"**
They tell screen readers what is open or selected. `inert` makes a closed answer invisible to the keyboard and screen readers too.

**"How does the FAQ animate an answer of any height?"**
A CSS grid row goes from `0fr` (0 height) to `1fr` (the content's height) with a transition. No JavaScript measures the height.

**"What is `DOMContentLoaded`, and why does your file start everything?"**
It fires when the HTML has been read, so all elements exist. `assem.js` is loaded last, so every other file's functions are already defined when it calls them.

**"What does `Promise.all` do on the home page?"**
It sends both requests (numbers and cards) at the same time and waits for both, which is faster than one after the other.

**"What is `IntersectionObserver`?"**
A browser tool that tells us when an element comes onto the screen. It's better than checking the position on every scroll event.

---

## 8. Your commits

The team worked on Anushervon's laptop, so your code so far was committed under his name (the README explains this). If you make more improvements in **your** files (the list at the top), you can commit them from your own computer with your own name:

```bash
git checkout main && git pull
git checkout -b asem/final
# … edit your files, test at http://localhost:3000 …
git add js/assem.js index.html               # only the files you changed
git commit -m "Explain what you changed in one line"
git push -u origin asem/final
```

Then open a pull request on GitHub and ask Darkhan or Anushervon to merge it. Ideas for real improvements in your area:
- follow the computer's own dark / light setting when nothing is saved yet (`prefers-color-scheme`);
- arrow-key movement between the tabs;
- an "open all / close all" link for the FAQ.
