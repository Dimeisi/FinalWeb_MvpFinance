# FinalWeb_MvpFinance
Fintech platform connecting Kazakhstan's SMEs with private investors through equity financing, ownership management, and employee equity solutions.

# SME Equity Market Kazakhstan

**Building a new equity investment ecosystem for Small and Medium Enterprises (SMEs) in Kazakhstan.**

> **ORTAQ** (Kazakh *ортақ*: "shared, common") is the working name of the platform.

## Project Documents

- [Product Specification](docs/SPEC.md): brand (name **ORTAQ**, colours), pages for the investor and business sides, payment and certificate flow, database, API, and the graded JavaScript features.

**Stack:** HTML, CSS and vanilla JavaScript in the browser; Node.js + Express + PostgreSQL on the server.

## Team and graded features

Each member's JavaScript is in **one file named after them**. Every page loads all of them. Each member owns one required feature (R1–R4) and one extra.

| Member | File | Required | Extra | Also in the file |
|---|---|---|---|---|
| Anushervon | `js/anushervon.js` | R3 · company cards from data (fetch + async/await), search, industry filter, "nothing found" (+ bonus: Loading + error) | Sort | server calls, header with role-based menu, footer, cards, bar-chart helper, marketplace, company page (+ similar businesses), portfolio (+ chart, contacts), raise page planner |
| Darkhan | `js/darkhan.js` | R4 · registration form validation (no reload, message per field, success, form cleared, 18+) | Equity calculator (live `input` event) | form helpers, login, sign-up step 1, new listing, dashboard (+ chart, investor contacts), invest, demo payment, certificate download, profile page |
| Sabina | `js/sabina.js` | R1 · burger menu | Favourites · watchlist for logged-in investors, header counter, saved in localStorage | home page industry chart |
| Assem | `js/assem.js` | R2 · dark/light theme saved in localStorage | Tabs (company page) + FAQ accordion | scroll animations, EN/RU language switch, home page |

Shared: `js/translations.js` (English/Russian text), `data/companies.js` (12 demo companies), `css/styles.css`.

## Run it on your computer

You need Node.js 22+ and PostgreSQL.

1. **Create the database** (once), in pgAdmin (right-click *Databases → Create → Database…*, name `ules`) or in Terminal:
   ```bash
   /Library/PostgreSQL/18/bin/createdb -U postgres -h localhost ules
   ```
2. **Create `server/.env`** (once): copy `server/.env.example` to `server/.env`, replace `YOUR_PASSWORD` with your PostgreSQL password and `JWT_SECRET` with any long random text. `.env` is ignored by git, so the password never reaches GitHub.
3. **Install, fill the database, start:**
   ```bash
   cd server
   npm install
   npm run db:setup     # tables + 12 demo companies (deletes old data!)
   npm start
   ```
4. Open **http://localhost:3000**. Demo accounts (password `demo12345`): `investor@ortaq.demo`, `business@ortaq.demo` (owns Bilim Lab).

Opening an HTML file by double-click also works for browsing: the marketplace then shows the demo companies from `data/companies.js`. Logging in and investing need the server.

## Put it online

**Server + database (Render, free).** Sign in at [render.com](https://render.com) with GitHub → **New → Blueprint** → this repository, branch `main`. Render reads `render.yaml` and creates `ortaq-api` and `ortaq-db`. Fill the database once from your computer: copy **ortaq-db → Connect → External Database URL**, then
```bash
cd server
DATABASE_URL="paste-the-external-url-here" npm run db:setup
```
If the service address is not `https://ortaq-api-e7dy.onrender.com`, change `RENDER_URL` at the top of `js/anushervon.js`. The free server sleeps after ~15 minutes and needs 30–50 seconds to wake up, so open the site a minute before the defense. The free database expires after 30 days.

**Website (GitHub Pages).** Repository admin only: **Settings → Pages → Deploy from a branch → `main` / root → Save**. The site appears at `https://dimeisi.github.io/FinalWeb_MvpFinance/`.

## About the Project

SME Equity Market Kazakhstan is a fintech platform concept designed to connect small and medium-sized businesses with private investors through equity-based financing.

The platform aims to make investing in private businesses more accessible, transparent, and structured while providing companies with alternative ways to raise capital and manage ownership.

Our vision is to develop a digital marketplace where businesses can attract investors, investors can discover private investment opportunities, and employees can participate in company growth through equity-based compensation.

## Key Features

### 1. SME Investment Marketplace
- Business profiles and company listings.
- Investment opportunities discovery.
- Business financial information and performance metrics.
- Funding goals and investment proposals.
- Investor interest and communication.

### 2. Equity & Ownership Management
- Company ownership structure management.
- Shareholder and ownership tracking.
- Cap table management.
- Equity allocation and dilution calculations.
- Investment history and ownership records.

### 3. Employee Equity & Stock Options
- Employee equity programs.
- Stock option management.
- Vesting schedules and cliff periods.
- Employee ownership tracking.
- Equity-based incentive management.

### 4. Investor Dashboard
- Investor profiles.
- Investment opportunity discovery.
- Watchlists and saved companies.
- Investment portfolio tracking.
- Business performance overview.

### 5. Business Dashboard
- Company profile management.
- Financial metrics and reporting.
- Investment readiness tools.
- Funding progress tracking.
- Investor inquiries management.

### 6. Business Verification & Transparency
- Company information verification.
- Business documentation management.
- Financial data transparency.
- Investment risk disclosures.
- Due diligence support.

## User Roles

The platform is designed for three main user groups:

| User | Main Purpose |
|---|---|
| Business Owners | Raise capital and manage company ownership |
| Investors | Discover and evaluate private businesses |
| Employees | Participate in company growth through equity programs |

Platform administrators will also manage user access, company verification, and content moderation.

## Business Model

Potential revenue streams include:

- SaaS subscriptions for businesses.
- Premium equity management tools.
- Business verification services.
- Investment-related service fees, subject to applicable regulations.
- Enterprise solutions and integrations.

## Vision

Our long-term vision is to build a digital infrastructure for private business ownership and investment in Kazakhstan.

We aim to help SMEs access alternative capital, give private investors access to business growth opportunities, and introduce modern equity ownership practices into the local business ecosystem.

## Development Roadmap

- [ ] Market research and validation.
- [ ] UI/UX design and prototyping.
- [ ] MVP development.
- [ ] Business registration and profiles.
- [ ] Investor registration and dashboard.
- [ ] Investment marketplace.
- [ ] Cap table management.
- [ ] Employee equity management.
- [ ] Business verification system.
- [ ] Legal and regulatory integration.
- [ ] Pilot launch in Kazakhstan.

## Project Status

**Status:** Concept / MVP Development

This project is currently under development. Features and functionality may change as the product evolves.

## Disclaimer

SME Equity Market Kazakhstan is currently a technology project concept. The platform does not currently offer regulated investment services or guarantee investment returns. Any future investment-related functionality will be developed subject to applicable laws and regulatory requirements in Kazakhstan.

---

**SME Equity Market Kazakhstan**  
*Connecting Businesses, Investors, and Ownership.*
