# Diaz Finance: System Plan

A private, invite-only web app for one family to track income, expenses, bills, savings and the money
actually available, in Philippine pesos (₱).

This file is the single overview: what the system is, the rules it follows, how it is built, what is done,
what is left, and how to ship it. Deeper technical detail lives in [docs/architecture.md](docs/architecture.md);
product intent in [PRODUCT.md](PRODUCT.md); the look in [DESIGN.md](DESIGN.md).

**Progress:** Phases 1, 2, 3 and 4 are built and tested. Phase 5 (final testing and deployment) is still to do.

---

## 1. Goals and non-goals

**Goals**
- One trustworthy place for the household to answer: what came in, what went out, what is due, what is left.
- Only the administrator can create accounts. Family members cannot register themselves.
- Every permission is enforced on the server, never only hidden in the screen.
- Money is always exact (integer centavos). Reports and the dashboard never disagree with each other.
- Works well on a phone, because that is where it will mostly be used.
- Runs on Firebase's free (Spark) plan and deploys to Vercel.

**Non-goals (on purpose)**
- No public sign-up, no bank connections, no payments. It is a family ledger, not a banking product.
- No multi-family / SaaS features. One family workspace (`FAMILY_ID`).
- No features that need Firebase's paid (Blaze) plan:
  - scheduled recurring-bill generation (replaced by an admin "Generate bills" button),
  - receipt uploads (Firebase Storage),
  - Firebase App Hosting.

---

## 2. Who can do what

| Capability | Administrator | Family Member |
|---|---|---|
| Sign in, change own password | yes | yes |
| View dashboard, income, expenses, bills, family members, reports | yes | yes |
| Record / edit / delete **own** income and expenses | yes | yes (only their own, only for their linked profile) |
| Record / edit / delete anyone's income and expenses | yes | no |
| Add / edit / pause / delete bills, record and void payments | yes | no (view only) |
| Export reports to CSV | yes | yes |
| View savings goals and their history | yes | yes |
| Create / edit / archive / delete goals; deposit and withdraw | yes | no (view only) |
| See in-app notifications | yes | yes |
| Create, edit, deactivate, delete accounts; reset passwords | yes | no |
| Manage family member profiles | yes | no |
| View audit logs, change settings | yes | no |

A member's login must be **linked to a family member profile** before they can record anything.
Deactivating an account takes effect on the next request.

---

## 3. Money rules

All amounts are integer centavos. No floating-point money anywhere. One module computes totals:
`src/lib/finance/calc.ts`.

- **Available balance** = opening balance + income received − expenses paid − bill payments made − savings contributions.
- **Bill payments are not expenses.** A bill is counted once, as a payment.
- **Unpaid bills never reduce cash.** Only payments do.
- **Savings are tracked separately** from expenses.
- **Partial payments** reduce what is still owed. Overpaying a bill is refused.
- **Bill status is worked out when you look**, never stored: paid, partly paid, unpaid, or overdue (still owed and past due).
  Nothing is "auto-paid" by the calendar.
- **Dates are calendar dates** (`YYYY-MM-DD`) in the Philippine day, so "the 5th" is the 5th everywhere.
  Income, expenses and payments cannot be dated in the future.

---

## 4. Phases

### Phase 1: Foundation (done)
- Next.js 16 app, TypeScript, Tailwind, shadcn/ui, Firebase Auth + Firestore + Admin SDK.
- Login with a server-side session cookie; forced password change on first login; forgot-password page.
- Roles and permissions, enforced server-side. Deactivation revokes sessions.
- User Management (admin): create account (generated or chosen temporary password, shown once), edit, reset password,
  activate / deactivate, delete. Account changes are written to the audit log.
- Family member profiles, linkable to a login.
- Firestore security rules (deny all client writes; read only for active members of the same family).
- Local emulators, seed script for the first admin.
- Design: dark charcoal and gold, installable PWA, bottom tab bar and bottom sheets on phones, redesigned sign-in.

### Phase 2: Financial transactions (done)
- Income and Expenses: record, edit, delete; one month at a time; search; filter by category and member;
  income shows each member's contribution.
- Bills, kept as three separate things: the **bill** (definition), the **month's instance** (what is owed that month),
  and every **payment**.
- Partial payments, payment history, voiding a mistaken payment (kept in history, never deleted).
- Recurring bills: created when a bill is added and by the admin's "Generate <month> bills" button; safe to run twice.
- Unpaid bills from earlier months carry forward into later months.
- Balance calculation logic and tests.

### Phase 3: Dashboard and reports (done)
- Dashboard: remaining balance, income, expenses, bills paid, unpaid bills, total savings; month or year view.
- Charts: income vs. spending, balance trend, expense breakdown by category; each has a table view.
- Lists: overdue bills, upcoming bills, recent transactions, latest family activity.
- Eight reports: income vs. expenses, all transactions, income, expenses, bills paid, unpaid bills,
  member contributions, annual summary. Filter by month, year, date range, family member.
- CSV export of any report (exact decimals, spreadsheet-formula safe, sign-in required).

### Phase 4: Savings and system management (done)
- **Savings goals** (`/savings`): goals with a target amount and optional target date; deposits and withdrawals; progress bar,
  amount left, and about how much to set aside each month; per-goal history. Saved in `savingsGoals` + `savingsTransactions`
  (the dashboard and balance already read the latter). Savings never count as expenses.
  - Everyone can view; only the administrator can change anything.
  - A goal's running total is updated in the same transaction as each entry, so two people acting at once cannot overdraw it.
  - You cannot withdraw more than is saved, and cannot undo a deposit that was already partly withdrawn.
  - A goal with history cannot be deleted, only archived (archived goals take no deposits but still count in total savings).
- **Audit log viewer** (`/audit-logs`, admin only): newest first, 50 per page, filter by person, area and date range.
- **Notifications, inside the app** (`/notifications` and the bell in the header): overdue bills, bills due within 7 days,
  an unpaid summary, and payments recorded in the last 7 days. Worked out when the page loads (no scheduler, no paid messaging
  service). The bell badge counts overdue and due-soon bills.
- **Settings** (`/settings`, admin): workspace name (shown in the sidebar), opening balance, and the date counting starts.
- **Not built:** receipt uploads (needs the paid plan). The expense form simply has no attachment field.

### Phase 5: Testing and deployment
- Re-run and extend: authentication, permission, calculation, security-rules and responsive tests.
- Error handling: friendly error and not-found pages, clear messages for failed saves.
- Security pass: response security headers, review of every server action's permission check, login-attempt limits review.
- Deploy to Vercel against a real Firebase project (checklist in section 8).
- Short admin guide: creating the first accounts, linking members, monthly routine.

### Future ideas (requested, not scheduled)

**Member requests (borrow / lend between family members).** Requested 2026-12-12; to be built later, after Phase 4 at the earliest.
- A family member can send a request to another family member, for example to borrow money.
- The person who receives the request can **accept** or **deny** it.
- Every request and its outcome (sent, accepted, denied, with who and when) is **recorded** and can be looked at later.
- Decisions (2026-12-12):
  - **Money only.** No items.
  - **Accepting changes balances** and creates a **repayment to track** for the borrower.
  - **The admin can see all requests**, not only the two people involved.
  - **The sender can cancel** a pending request.
- **Two kinds of request** (2026-12-12). Example: Derrick needs money and asks Jeanie.
  1. Derrick (the requester) chooses the kind when he sends it:
     - **Important need, no repayment:** the money is given; nothing is paid back.
     - **Needs repayment:** the money must be paid back.
  2. Jeanie (the receiver) sees which kind it is. She cannot change the kind.
  3. For a request that needs repayment, Jeanie **sets the repayment date** when she accepts. (No date for a no-repayment request.)
  4. After Jeanie accepts (or denies), Derrick sees the result, and for a repayment request the date she set.
  5. An accepted request **shows on Derrick's dashboard** (money received, and what he still owes and by when).
- **No expiry:** a pending request stays open until the receiver answers or the sender cancels it. (Decided 2026-12-12.)
- **Partial repayments allowed:** the borrower can pay back in parts, recorded like bill payments, until nothing is owed. (Decided 2026-12-12.)
- Nothing in this feature is still open. Not built yet; scheduled after Phase 5 unless you say otherwise.
- It would likely need a new collection (for example `memberRequests`) and an entry in the in-app notifications and the audit log.

---

## 5. How it is built

**Stack:** Next.js 16 (App Router, Server Actions) · TypeScript · Tailwind CSS v4 · shadcn/ui (Base UI) ·
Lucide icons · Recharts · Firebase Auth + Cloud Firestore · Firebase Admin SDK · Zod · Vitest · Space Grotesk.

**Layers.** Each depends only on the one below it:

```
app/ (pages and UI)
  -> actions/ (check permission, validate with Zod, call the service)
    -> lib/data/ (business logic and Firestore access)
      -> lib/firebase/ (Admin SDK, Auth REST)
```

- Pure logic (money, dates, balance, series, reports, CSV, report parameters) lives in `src/lib/finance/` and
  `src/lib/money.ts`, free of Firebase, so it is easy to test.
- All reads and writes go through the server using the Admin SDK. The browser never talks to Firestore.
- Firestore rules are a second wall: deny every client write; allow reads only for active members of the same family.
- `src/proxy.ts` only does an early "has a cookie?" redirect. It is not the security check.
  The real check is `getSessionUser()` (verifies the session, including revocation, and loads the account from Firestore).

**Pages**

| Route | Purpose |
|---|---|
| `/login`, `/forgot-password`, `/change-password` | Sign in, reset, forced first-login change |
| `/dashboard` | Totals, charts, bills, activity (month or year) |
| `/income`, `/expenses` | Monthly lists, record / edit / delete |
| `/bills` | This month's bills, all bills, pay, history, generate |
| `/reports`, `/reports/export` | Eight reports; CSV download |
| `/family-members` | Profiles |
| `/users` | Accounts (admin) |
| `/account` | Own account and password |
| `/savings` | Savings goals, deposits, withdrawals, history |
| `/notifications` | Overdue, upcoming and unpaid bills; recent payments |
| `/audit-logs` | Who did what, when (admin) |
| `/settings` | Workspace name, opening balance (admin) |

---

## 6. Data (Cloud Firestore)

Every document carries `familyId`. Money is integer centavos. Transaction dates are `YYYY-MM-DD` strings.

| Collection | Holds | Phase |
|---|---|---|
| `users/{uid}` | Profile, role, status, forced-password-change flag, linked member | 1 |
| `usernames/{name}` | Username to uid index (guarantees unique usernames); server-only | 1 |
| `familyMembers` | People in the household, optional linked login | 1 |
| `auditLogs` | Who did what, when; never holds secrets | 1 writes, 4 viewer |
| `financialSettings/{familyId}` | Workspace name, opening balance and date | 1 seed, 4 editor |
| `incomeTransactions` | Income records | 2 |
| `expenses` | Expense records | 2 |
| `bills` | Bill definitions (name, amount, monthly or one-time, due day, assignee, active) | 2 |
| `billInstances/{billId_YYYY-MM}` | What is owed for one bill in one month, with the running paid amount | 2 |
| `billPayments` | Every payment; mistaken ones are voided, never deleted | 2 |
| `savingsTransactions` | Savings deposits and withdrawals | 3 read, 4 write |
| `savingsGoals` | Goal name, target amount and date, status, running saved amount | 4 |

Categories (income, expense, bill, payment method) are fixed lists in code, not collections.
Passwords exist only in Firebase Authentication, never in Firestore or the logs.

Composite indexes the app needs are in `firestore.indexes.json` and must be deployed with the rules.

---

## 7. Testing

| Layer | Command | What it covers | Today |
|---|---|---|---|
| Unit | `npm test` | Money, dates, balance, series, reports, CSV, report parameters, savings progress, notifications, Phase 4 validation | 79 tests |
| Security rules | `npm run test:rules` | Who can read or write each collection | 21 tests |
| Integration | `npm run test:integration` | Accounts, income, expenses, bills, payments, balance, dashboard, settings, savings, audit viewer, notifications against the emulators | 72 tests |
| Browser (scripted) | run from the scratch folder | Real sign-in, forms, permissions, exports, phone layout | 95 checks across three suites |

Also run `npm run typecheck` and `npm run lint`. `npm run test:all` runs the first three layers.
The two emulator commands start and stop the emulators themselves; if the emulators are already running,
run the test runner directly against them.

---

## 8. Running and shipping

**Run locally (no Firebase account needed):** `npm install`, then `npm run emulators`, `npm run seed:admin`, `npm run dev`.
Dev admin comes from `.env.local` (`ADMIN_*`). Change it before real use.

**Environment variables** (all server-only): `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`,
`FIREBASE_WEB_API_KEY`, `FAMILY_ID`, `SESSION_MAX_DAYS`; for the first admin only: `ADMIN_NAME`, `ADMIN_USERNAME`,
`ADMIN_EMAIL`, `ADMIN_PASSWORD`. The two `*_EMULATOR_HOST` variables must be removed in production.

**Deploy checklist (Vercel + Firebase free plan)**
1. Create a Firebase project; enable Email/Password sign-in; create the Firestore database.
2. Create a service account and copy the project id, client email, private key and web API key.
3. Deploy rules and indexes: `firebase deploy --only firestore:rules,firestore:indexes`.
4. Add the environment variables in Vercel (never prefix them with `NEXT_PUBLIC_`; remove the emulator hosts).
5. Run `npm run seed:admin` once against the real project with a strong `ADMIN_PASSWORD` of your own.
6. Deploy to Vercel; open the site over HTTPS; sign in as the admin and change the password.
7. Create family profiles, create each member's account, link them, and hand over the temporary passwords in person.

**Notes**
- The session cookie is marked Secure only when the request arrives over HTTPS, so the app also works when
  opened over plain `http` on a home network. On Vercel it is always Secure.
- Local screens and test data live in the emulator; nothing reaches real Firebase until step 5.

---

## 9. Known limits and decisions to revisit

- No scheduler: recurring bills are generated by an admin click (and when a bill is added). A paid plan would allow automatic generation.
- No receipt uploads (paid plan).
- Lists load one month at a time; search and filters run on that month in the browser. Fine for one household; revisit if a month ever has thousands of records.
- Reports are capped at five years per request.
- A bill payment belongs to the household, not to one person, so member filters leave bill payments out.
- Category lists are fixed in code. Adding a category means a small code change.
- Single family workspace. Supporting several families would need per-family admin and signup rules.
- Savings are managed by the administrator only. Letting members add to their own goals would need a per-goal owner and rules like income and expenses have.
- Notifications have no read/unread state: they are recomputed on every load, so they disappear when the bill is paid.
- The audit viewer filters by person, area and dates, but not free-text search.
