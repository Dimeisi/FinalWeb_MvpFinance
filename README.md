# FinalWeb_MvpFinance
Fintech platform connecting Kazakhstan's SMEs with private investors through equity financing, ownership management, and employee equity solutions.

# SME Equity Market Kazakhstan

**Building a new equity investment ecosystem for Small and Medium Enterprises (SMEs) in Kazakhstan.**

> **Üles** (Kazakh *үлес*: "a share") is the working name of the platform.

## Project Documents

- [Product Specification](docs/SPEC.md) — brand (name **Üles**, colours), pages for the investor and business sides, payment and certificate flow, database, API, and the graded JavaScript features.
- [Running and deploying](docs/DEPLOY.md) — run it on your computer, put it online (Render + GitHub Pages).

## Quick start

```bash
cd server
cp .env.example .env      # then put your PostgreSQL password in .env
npm install
npm run db:setup          # tables + demo data
npm start                 # http://localhost:3000
```

Demo accounts (password `demo12345`): `investor@ules.demo`, `business@ules.demo`.

**Stack:** HTML, CSS and vanilla JavaScript in the browser; Node.js + Express + PostgreSQL on the server.

## Midterm 2 features

| Feature | Page | File | Owner |
|---|---|---|---|
| R1 · Burger menu | every page | `js/common.js` → `setupBurger` | _TBD_ |
| R2 · Dark / light theme, saved in localStorage | every page | `js/common.js` → `setupTheme` | _TBD_ |
| R3 · Company cards from data (fetch + async/await), search, industry filter, "nothing found" | `marketplace.html` | `js/marketplace.js`, `js/cards.js` | _TBD_ |
| R4 · Form validation (no reload, message per field, success, form cleared; 18+ check) | `register.html` | `js/register.js`, `js/forms.js` | _TBD_ |
| Sort (raised, valuation, name — both directions) | `marketplace.html` | `js/marketplace.js` → `sortCompanies` | _TBD_ |
| Favourites: watchlist with header counter, saved in localStorage | `marketplace.html`, header | `js/common.js` → `toggleWatch`, `js/cards.js` | _TBD_ |
| Calculator: live equity share with the `input` event | `company.html`, `invest.html` | `js/calculator.js` | _TBD_ |
| Accordion (FAQ) | `about.html`, `business.html` | `js/faq.js` | _TBD_ |
| Bonus · data loaded with `fetch` + "Loading…" + error message | `marketplace.html` | `js/cards.js` → `loadCompanies` | — |

Extra (not graded): login and registration, PostgreSQL database, demo payment, PDF ownership certificate, business dashboard, English/Russian.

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
