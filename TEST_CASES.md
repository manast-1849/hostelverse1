# Hostelverse 2.0 — Hackathon Test and Demo Checklist

Status meaning: **covered** = checked by a local mock Express-route harness or pure-function test; **manual** = must be verified after `npm install` on a browser; **production blocker** = requires further infrastructure.

## Essential flows

| ID | Test | Expected result | Test type |
|---|---|---|---|
| AUTH-01 | Register using unique email and 10+ character password | Account created with student role; six recovery codes returned once | covered |
| AUTH-02 | Try duplicate email registration | Rejected | covered |
| AUTH-03 | Sign in with wrong password | 401; no session | covered |
| AUTH-04 | Reset password with wrong recovery code | Rejected | covered |
| AUTH-05 | Reset password with correct one-time code twice | First succeeds; replay rejected | covered |
| AUTH-06 | Sign out or change password | Session revoked; private operations require login | manual |
| AUTH-07 | Try mess admin action as a student | 403 | covered |
| MESS-01 | Open Friday mess menu | Matches the source document's Friday breakfast/lunch/snacks/dinner | covered |
| MESS-02 | Open Sunday snacks | Correctly shows service **off** | covered |
| MESS-03 | Vote yes then change to maybe for same meal | One current vote, changed to maybe | covered |
| MESS-04 | Vote for a meal with no service | Rejected | covered |
| MESS-05 | Compare predicted vs recorded actual attendance | Forecast uses prior observations; charts show entered actual values | manual |
| MESS-06 | Record same actual attendance twice | Second recording rejected | covered |
| MESS-07 | Edit menu as mess staff | Updated weekly menu appears for students | manual |
| FOOD-01 | Add two Masala dosa (demo price ₹65 each) | Cart total ₹130 | covered |
| FOOD-02 | Place order | Order assigned number and status `placed` | covered |
| FOOD-03 | Try to mark order ready as a student | Rejected | covered |
| FOOD-04 | Canteen operator updates sequentially | `placed → accepted → preparing → ready → collected` | covered |
| FOOD-05 | Skip order workflow status | Rejected | covered |
| FOOD-06 | Set item unavailable | New orders for this item rejected | covered |
| FOOD-07 | Edit item price and preparation time | New orders use changed price/time | covered |
| FOOD-08 | Open two browsers | Status updates arrive to student in near real-time | manual |
| SKILL-01 | Create a skill card | Public skill card visible in discover results | covered |
| SKILL-02 | Search by skill | Card filtered by text and availability | manual |
| SKILL-03 | Apply for own service | Rejected | covered |
| SKILL-04 | Request service from another student | Request recorded for both parties | covered |
| SKILL-05 | Try to accept a request as the requester | Rejected | covered |
| SKILL-06 | Complete `accepted → in_progress → delivered → completed` | Only authorized party may make each transition | covered |
| SKILL-07 | Review verified completed work twice | Only one client review allowed | covered |
| CIRCLE-01 | Create future SkillCircle | Listing created with capacity | covered |
| CIRCLE-02 | Join same session twice | Duplicate join rejected | manual |
| CIRCLE-03 | Host marks a future session completed | Rejected | covered |
| CIRCLE-04 | Host verifies real attendees after session time | Attendees +3 Karma; host +5 if attendees exist | manual |
| CIRCLE-05 | Unverified participant submits feedback | Rejected | manual |
| TRUST-01 | Lender invites another registered student | Agreement proposed | covered |
| TRUST-02 | Borrower accepts; lender generates code | Unique handover code visible only to lender | covered |
| TRUST-03 | Borrower guesses wrong code | Rejected | covered |
| TRUST-04 | Borrower confirms correct code | Agreement becomes active | covered |
| TRUST-05 | Borrower requests return; lender confirms | Agreement completes, Trust activity updates | covered |
| TRUST-06 | Owner submits duplicate review | Rejected | covered |
| TRUST-07 | Borrower appeals reviewed transaction | One appeal recorded | covered |
| TRUST-08 | Super admin upholds appeal | Rating invalidated and excluded from Trust calculation | covered |
| PROFILE-01 | Update own bio and skills | Profile persists after refresh | manual |
| UI-01 | Open original Marketplace, Gaming, Rides, Messages, Lost & Found, Groups, Events | All existing routes remain accessible | manual |
| UI-02 | Navigate at widths 390px, 768px, 1440px | No clipped controls or horizontal overflow | manual |
| UI-03 | Enable night earth theme | Preferences persist after reload | manual |
| UI-04 | Use keyboard and reduced-motion preference | Focus visible; motion reduced when requested | manual |

## Demo account roles

- **Student A:** Register through the UI. Save recovery codes.
- **Student B:** Register through the UI in a second private window.
- **Operator:** Create once with `npm run setup:admin` and a strong secret password from environment variables; do not share credentials with judges.
- Legacy Marketplace includes **fictional demo profile switching**; this must not be described as real student authentication.

## Measurements to collect before the final pitch

- **Mess:** Forecast absolute error (MAE) across at least 5–10 recorded meals and participation rate. Do not claim measured waste reduction without actual waste data.
- **Canteen:** Order acceptance-to-ready time, pickup wait and order completion rate on real or clearly labeled simulated sessions.
- **Freelance:** Time from skill search to request, number of matches and completed work.
- **Sharing:** Number of verified returns, on-time return rate and appeal/dispute outcomes.
- **Learning:** Sessions completed, verified attendance and feedback volume.

**Testing note:** Local route-level checks passed 67 calls in a mock Express harness, and React JSX parsed cleanly. A full browser/Vite build and visual regression check could not be run in the artifact environment because npm registry DNS was unavailable. Run manual tests locally before the event.
