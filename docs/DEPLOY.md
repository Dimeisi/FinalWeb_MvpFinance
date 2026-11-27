# Running and deploying Üles

## 1. Run on your own computer

You need Node.js 22+ and PostgreSQL (both already installed on Anushervon's Mac).

1. **Create the database** (once). In Terminal:
   ```bash
   /Library/PostgreSQL/18/bin/createdb -U postgres -h localhost ules
   ```
   It asks for the password you chose when installing PostgreSQL.

2. **Create `server/.env`** (once): copy `server/.env.example` to `server/.env` and replace
   `YOUR_PASSWORD` with your PostgreSQL password, and `JWT_SECRET` with any long random text.
   `.env` is ignored by git, so the password never reaches GitHub.

3. **Install, fill the database, start:**
   ```bash
   cd server
   npm install
   npm run db:setup     # creates tables + 12 demo companies (deletes old data!)
   npm start
   ```

4. Open **http://localhost:3000**. Demo accounts (password `demo12345`):
   - investor: `investor@ules.demo`
   - business: `business@ules.demo` (owns Bilim Lab)

## 2. Put the server and database online (Render, free)

1. Sign in at [render.com](https://render.com) with GitHub.
2. **New → Blueprint**, choose the repository `Dimeisi/FinalWeb_MvpFinance`, branch `main`.
   Render reads `render.yaml` and creates the `ules-api` web service and the `ules-db` database.
3. Fill the database once, from your computer: in Render open **ules-db → Connect → External
   Database URL**, copy it, then:
   ```bash
   cd server
   DATABASE_URL="paste-the-external-url-here" npm run db:setup
   ```
4. Copy the web service address (for example `https://ules-api.onrender.com`). If it is different,
   change `RENDER_URL` at the top of `js/api.js` and commit.

Free-plan notes: the server sleeps after ~15 minutes without visitors and takes 30–50 seconds to wake
up — open the site a minute before the defense. Render's free database expires after 30 days.

## 3. Put the website online (GitHub Pages)

Only the repository admin can do this: **Settings → Pages → Source: Deploy from a branch →
`main` / root → Save**. The site appears at `https://dimeisi.github.io/FinalWeb_MvpFinance/`.

If the server is unreachable, the marketplace still shows the sample companies from
`data/companies.json`; logging in and investing need the server.
