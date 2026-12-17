# Hostelverse 2.0 — One Hostel. One Community. Endless Possibilities.

A visually upgraded full-stack **hackathon prototype** that **preserves the original Hostelverse marketplace** and adds authenticated, transactional hostel services. Built with **React 19, Vite 6, Node.js/Express 4, Server-Sent Events (SSE), and a file-backed data store**. No generative AI or external AI API is integrated.

Warm ivory, sand beige, terracotta, sage, and espresso. Mobile-friendly pages, feedback states, status badges, hover interactions, student Passport and Skill Cards.

## Quick start on Windows

1. Unzip the downloaded folder.
2. Install Node.js **20 or newer**: https://nodejs.org/
3. Double-click **START_WINDOWS.bat** inside the extracted `hostelverse` folder.
4. Open **http://localhost:5173** in Chrome or Edge.

The first launch downloads npm dependencies, so an internet connection is needed.

### Start manually (Windows/macOS/Linux)

```sh
cd hostelverse
npm install
npm run dev
```

The website is at **http://localhost:5173**; the API is at **http://localhost:8787**. Vite proxies `/api` to Express (see `vite.config.js`). Both processes must remain running.

For a built local site:

```sh
npm run build
npm start
```

Then open **http://localhost:8787**. Run npm start **only after** a successful build.

## What's preserved from the original website?

The entire original marketplace UI and its demo flows: sell, rent, swap, donate, gaming equipment, travel together, request board, skill exchange, lost/found, group purchases, events, messages, booking requests, demo reviews, favorites, sample profile switching, reports, mobile navigation, and live shared demo updates. The existing code remains in `src/App.jsx`, `src/seed.js` and `src/storage.js`.

**Important separation:** The older marketplace and sample accounts are **an unauthenticated, fictional shared demo**. They are not real verified transactions, and they **do not contribute to the new Passport**. The new services in `src/UpgradeHub.jsx` use authenticated accounts and server-side role checks. This intentionally avoids falsely presenting demo profiles as verified students.

## New modules, with implemented server interactions

| Module | Functional actions |
|---|---|
| Real accounts | Register and sign in; scrypt password hashing; HttpOnly sessions; profile editing; logout; password change; one-time recovery codes |
| My Live Dashboard | Personalized open order count, poll participation, service requests, learning sessions, Passport and quick actions |
| Mess intelligence | Full weekly source menu; daily yes/no/maybe polls; unique editable vote per student/meal; forecast and indicative range; actual attendance recording (staff only); automatic forecast feedback |
| Canteen & pickup | Browse sample items, cart, quantities, order totals, estimated preparation minutes, live queue, cancellation, staff transitions, menu stock/price/prep-time editing |
| Freelance studio | Skill-first discoverability, availability filters, student Skill Cards, project requests, acceptance, milestones, delivered/complete status, verified client reviews |
| SkillCircles | Create student learning sessions; browse, join/leave; capacity limits; host-verified attendance **after** scheduled time; participant feedback and karma points |
| Trust Passport | Separate sharing Trust Score, Skill Rating, and Karma; identity-linked borrower/lender agreements; code-confirmed pickup; return confirmation; verified one-time reviews; disputes, appeals, staff decisions |
| Campus guide & expenses | Conceptual hostel service view; directory category filters; separate canteen spend and freelance request budget ledger; theme toggle |
| Notifications | Account-level notifications for orders, skills, handovers and learning activities; mark as read; live SSE refresh |

### Real mess menu

The junior boys' hostel **Naina Caters** weekly mess menu, **ABES Boys' Hostel (ABESEC & ABESBS), Ghaziabad**, is transcribed from the attached menu effective **2 November 2026**. It includes breakfast, lunch, snacks and dinner for **Monday through Sunday**, and explicitly shows **Sunday snacks as off**.

The supplied source is included at `public/junior-mess-menu-2026.pdf` and accessible via the **Original PDF** link in Food & Mess. It is separate from the canteen menu. The canteen items and prices are **fictional placeholders** until staff replace them.

### Mess prediction algorithm

The non-AI forecast in `prediction.js` starts from a 72% prior attendance rate, blends smoothed historical attendance with day-of-week and overlapping menu descriptions, calibrates yes/maybe/no response rates, then uses an adaptive blend between poll intentions and the historical estimate. The resulting count is clamped between zero and eligible residents. Actual meal counts, recorded by a mess operator, become future historical observations. The indicative uncertainty band uses historical absolute prediction errors with conservative bounds.

**Not an ML/PID claim:** It uses weighted statistics with shrinkage and feedback, not a PID controller or trained AI. Before enough actual data exists, the interface labels the forecast **experimental** and must not be represented as validated accuracy. Mess attendance estimates do not equal canteen orders.

### Reputation calculations

- **Sharing trust:** Computed only after an authenticated borrow agreement is accepted, a one-time handover code is confirmed, the borrower requests return, and the lender confirms completion. It combines smoothed on-time reliability and shrunk verified ratings, so one early review has limited impact. New members remain `New` rather than receiving a low score.
- **Skill rating:** Average of one-time verified reviews on completed, authenticated freelance service requests.
- **Community karma:** Earned for attendance verified by a SkillCircle host; the host receives points only when at least one attendee is verified. Duplicate joins or feedback do not grant more points.
- **Dispute/appeal:** Either agreement party can flag an active exchange; authorized staff can resolve a dispute. A party can appeal a completed agreement's rating; if a super admin upholds it, the review is excluded from the Trust calculation. Scores cannot be purchased.

**A Trust Score is community transaction feedback, not a financial credit rating.** Users should not be denied essential services based on an unreviewed or small transaction history.

## Staff roles (required to test admin pages)

The registration form creates **student** accounts only. Admin rights **cannot** be granted from the UI. Bootstrap an admin account locally, from the project folder, using environment variables. **Choose your own secret password; do not use demo default passwords.**

In **Windows PowerShell**:

```powershell
$env:ADMIN_EMAIL="operator@yourcollege.edu"
$env:ADMIN_PASSWORD="Choose_A_Long_Secret_Password_Here"
$env:ADMIN_ROLE="super_admin"
npm run setup:admin
```

In **macOS/Linux**:

```sh
ADMIN_EMAIL=operator@yourcollege.edu ADMIN_PASSWORD='Your-Own-Long-Secret' ADMIN_ROLE=super_admin npm run setup:admin
```

Start/restart the backend after creating/updating the admin. Staff can sign in under **My real account**, then go to **Food & mess → Service control**. The `super_admin` role also sees appeals in **Trust Passport**.

Role choices: `mess_admin`, `canteen_admin`, or `super_admin`. Staff writes are restricted on the backend. The `super_admin` bootstrap script is `scripts/create-admin.mjs`; never deploy it as a public endpoint.

## How to demonstrate the main workflows

1. **Student account:** Register, securely save the one-time recovery codes, and sign in.
2. **Poll → prediction:** Visit Food & mess, choose today's dinner, vote. See prediction / participation update. Admin records actual attendance, and that record improves future history.
3. **Canteen:** Add an item, place an order, use **Service control** as a canteen admin to move it **Placed → Accepted → Preparing → Ready → Collected**. Watch the student view update (open two browser sessions).
4. **Freelancing:** Have student A publish a Skill Card; student B sends a project brief; A accepts, works and marks delivered; B marks complete and reviews.
5. **Trust Passport:** Student A creates a borrowing agreement for B's account email; B accepts; A generates a pickup code; B enters it to confirm; B requests return; A confirms return and can give one verified review.
6. **Learning:** Create a future SkillCircle, invite another student, join it. After its actual scheduled time, the host verifies attendance and Karma is issued.
7. **Legacy marketplace:** Explore the earlier buy/rent/swap/ride/community screens using **Demo profile** switching. These remain fictional demonstrations.

## Data and deployment limits

- New authenticated service records persist in `hostelverse-v2-data.json` (generated automatically) and update across connected browsers via SSE. The server uses JSON-file storage suitable for **single-process local demonstrations**, not production concurrency or multi-instance hosting.
- Existing fictional marketplace data persists in `hostelverse-demo-data.json` and per-browser localStorage. The **legacy `/api/change` endpoint is intentionally unauthenticated for the demo**. It is **disabled automatically in `NODE_ENV=production`** unless explicitly overridden; do not enable it in public deployment.
- Browser-entered passwords are stored on the new server as salted scrypt hashes, but **email ownership is not verified**. Optional `ALLOWED_EMAIL_DOMAIN` is merely a text restriction, not proof of school membership.
- No actual bank wallet, escrow, online payments, SMS/push notifications, email verification, email recovery links, pharmacy purchasing, map routing, or external identity proofing exists. The recovery-code password reset **does** work without email. Campus guide locations are conceptual, not real coordinates.
- Actual canteen stock, prices, preparation capacity and pickup timings must be supplied by authorized vendors before live use. The current sample menu is fictional.
- No pharmacy medication sales, prescription handling, or paid completion of students' graded assessments is implemented. Study skills and support are the intended use.
- **Before public launch:** migrate *all* marketplace endpoints to authenticated, owner-checked server transactions; use a transactional database (PostgreSQL/Firestore), secure object storage, email verification and account recovery, institution approvals, moderation, CSRF protections suited to your deployment, backups, rate limiting across multiple workers, stronger code expiration/rotation, and privacy/compliance review.
- Password reset codes must be stored offline and kept private. Admin email, password, recovery codes and generated JSON data files must never be committed to Git.

## Environment / tests

The project is intended to run with `npm install` followed by `npm run dev`. Backend syntax was checked using Node 22, the JSX parsed using TypeScript's JSX parser, pure prediction/passport functions were exercised, and a local Express-route **mock harness** exercised **67 API calls** including permissions and status transitions. **npm dependency installation could not be completed in the artifact-building environment because the npm registry was unreachable**, so a full Vite browser build was **not** verified here. Please run the build locally before submitting the hackathon entry.

## File map

```
hostelverse/
  src/App.jsx               Original UI, preserved and extended with navigation
  src/UpgradeHub.jsx        New account-backed pages and workflows
  src/styles.css            Original earthy design + expanded branded UI
  src/seed.js               Original fictional marketplace data
  src/storage.js            Original browser storage
  src/main.jsx              React entry
  mess-menu.js              Weekly junior mess menu source transcription
  prediction.js             Rule-based forecast + separate passport calculations
  server.mjs                Original demo Express/SSE server + V2 API mount
  server-v2.mjs             Auth, permissions, persistent new service APIs
  scripts/create-admin.mjs  Staff-account bootstrap (local CLI)
  public/junior-mess-menu-2026.pdf
  package.json, vite.config.js, index.html, START_WINDOWS.bat
```

The `preview.png` and `preview-mobile.png` files are inherited screenshots of the **original** website, not screenshots of the upgraded modules.

Use the source code and live flows in your pitch: **reliable implementation and measurable community value matter more than extra empty tabs.**
