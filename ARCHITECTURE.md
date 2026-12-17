# Hostelverse 2.0 Architecture & Migration Notes

## Two subsystems, intentionally not merged silently

**Legacy community demo** — `src/App.jsx` uses `src/seed.js` and `src/storage.js` with optional unauthenticated shared demo mutations to `/api/change` and SSE `/api/live`. It contains all previous marketplace, rentals, gaming, cab-pooling, requests, lost/found, groups, events and sample messages. It is preserved to avoid regression, but its profile switcher is **not an authentication layer**.

**Account-backed V2** — `src/UpgradeHub.jsx` uses `/api/v2/*` from `server-v2.mjs`. Real registered student accounts, hashed passwords, sessions, stored server data, member-filtered records, role-gated admin mutations, skill-first service workflows, mess polls/prediction, canteen ordering, learning circles, verified borrowing agreements and Passport.

Both are mounted in the same Express server. New account-backed records are in `hostelverse-v2-data.json`; legacy fictional records are in `hostelverse-demo-data.json`. V2 updates push SSE change events through `/api/v2/events`, triggering clients to re-fetch filtered state. This is fine for a local **single-process hackathon demo**; not a production message bus.

## Data model (file collections)

- `users`: ID, name, email, scrypt hash, role, hostel, college, skills, bio, recovery hashes.
- `sessions`: hash of random token, user ID, expiry. Cookies are HttpOnly, SameSite Lax (Secure when NODE_ENV=production).
- `messVotes`: one `{userId,date,meal}` logical key; mutable until that day closes.
- `messHistory`: staff-verified date/meal actual count, predicted count at time of recording, eligible residents, source menu.
- `messOverrides`: day/meal override map over the supplied published menu.
- `canteenMenu`: staff-editable price, preparation minutes and stock availability.
- `canteenOrders`: immutable quoted line prices, owner ID, status, queue ETA, timestamps, pay-at-counter label.
- `freelancers`: one skill-first card per user, with availability, price, experience.
- `serviceRequests`: requester/freelancer, budget, brief, deadline, status, verified review.
- `circles`: host, topic, schedule, capacity, joined IDs, verified attendance and feedback.
- `karma`: immutable contribution log with source ID, user ID, points, reason.
- `agreements`: lender/borrower IDs, due time, guarded transaction state, pickup handover code, return status, optional review/dispute.
- `appeals`: requester, agreement, reason, pending/decision and moderation audit metadata.
- `notifications`: account-specific messages from real V2 actions.

## State transitions

```text
Canteen: placed -> accepted -> preparing -> ready -> collected
                \-> cancelled (before preparation, if authorized)

Freelancing: pending -> accepted -> in_progress -> delivered -> completed -> reviewed
             \-> declined    (freelancer)
             \-> cancelled   (client while pending)

Borrowing: proposed -> accepted -> handover_pending -> active
                        -> return_pending -> completed -> reviewed
             \-> declined (borrower)
             \-> disputed (active or return pending) -> admin resolution

SkillCircle: scheduled -> completed, only after the scheduled time.
```

## Permissions

Only authenticated members can vote, order, request services, host sessions or create lending agreements. `mess_admin` manages mess attendance and menu. `canteen_admin` manages canteen orders/menu. `super_admin` can perform both and resolve disputes/appeals. Client/owner checks on server prevent self-reviews, unauthorized order actions, and forged status transitions. Admin status is assigned by local CLI, never via registration.

## Replicable demo data / secrets

`mess-menu.js` transcribes the user-supplied PDF, which is retained at `public/junior-mess-menu-2026.pdf`. This is a **published menu**, not evidence of meal attendance. Canteen prices, 200 eligible residents, the 72% attendance prior, and default service estimates are **demonstration assumptions** and should be labeled as such in a pitch.

Do not commit generated `hostelverse-v2-data.json`, generated `hostelverse-demo-data.json`, `.env`, recovery codes, passwords or copies of production personal data. Set `ALLOWED_EMAIL_DOMAIN` to restrict text domains only if useful; it does **not** verify account ownership.

## Production migration plan

1. Move `users`, sessions and private data to a transactional database with migrations and unique constraints.
2. Add college SSO or authenticated email verification and account recovery delivery.
3. Refactor original legacy marketplace to use V2 student IDs and owner-checked server APIs; disable public demo mutations (already disabled by default in production mode).
4. Implement atomic booking availability and QR/handover code expiry, audit and consent retention rules.
5. Add validated campus-service/vendor onboarding, messaging authorization, stronger abuse moderation, monitoring, backups, privacy assessment and HTTPS deployment.
6. Connect a regulated payment partner only if the campus and applicable legal requirements permit; no in-app stored-value wallet in this release.
