# Diaz Finance — Architecture

Private, invite-only household finance app. Next.js (App Router) + Firebase Auth + Cloud Firestore,
designed to run entirely on Firebase's **free Spark plan** (no Cloud Functions, Storage or App Hosting).

## 1. Architecture

```
Browser ──(HTML / Server Action POST)──▶ Next.js server ──(Admin SDK)──▶ Firestore + Auth
   ▲                                       │
   └────────── no Firebase SDK, no keys ───┘
```

* **Server-only data access.** The browser never talks to Firebase. Pages are Server Components; mutations are
  Server Actions. Everything uses the Firebase Admin SDK, whose credentials never leave the server.
* **Layers** (each depends only on the one below):
  `app/ (pages, UI)` → `actions/ (authorize + validate + call service)` → `lib/data/ (business logic, Firestore)` →
  `lib/firebase/ (Admin SDK, Auth REST)`.
* **Defense in depth.** Firestore rules deny every client write and allow client reads only to *active* family
  members of the same family. They are a second wall; the server is the first.
* **Money** is integer centavos everywhere (`lib/money.ts`). No floats.
* **No Blaze-only features.** Not implemented on purpose: scheduled recurring-bill generation, receipt uploads,
  Firebase App Hosting. Overdue / due-soon status is computed at read time (Phase 2); recurring bills get a manual
  admin "generate this month" action instead of a scheduler.

## 2. Firestore structure

All documents carry `familyId` (the single workspace id from `FAMILY_ID`). Timestamps are Firestore timestamps.

| Collection | Phase | Key fields |
|---|---|---|
| `users/{uid}` (uid = Auth uid) | 1 | familyId, fullName, username, email, role (`admin`/`member`), status, mustChangePassword, familyMemberId, createdBy, createdAt, updatedAt |
| `usernames/{username}` | 1 | uid — unique-username index, server-only (not in the original list; needed for atomic uniqueness) |
| `familyMembers/{id}` | 1 | familyId, fullName, relationship, phone, email, status, userId, createdAt, updatedAt |
| `auditLogs/{id}` | 1 (writes) / 4 (viewer) | familyId, userId, userName, action, module, description, targetId, createdAt |
| `financialSettings/{familyId}` | 1 (seed) / 4 | currency, openingBalanceCentavos, openingBalanceDate |
| `incomeTransactions/{id}` | 2 | familyId, familyMemberId, category, amount (centavos), date ("YYYY-MM-DD"), description, createdBy, createdByName, createdAt, updatedAt |
| `expenses/{id}` | 2 | familyId, name, category, amount, date, paidBy (familyMemberId), description, createdBy … |
| `bills/{id}` | 2 | the *definition*: name, category, expectedAmount, recurrence (`monthly`/`once`), dueDay or dueDate, startMonth, assignedMemberId, active |
| `billInstances/{billId_YYYY-MM}` | 2 | what is owed for one bill in one month: dueDate, expectedAmount, paidAmount (running total), settled. Deterministic id, so generating twice can never duplicate |
| `billPayments/{id}` | 2 | billInstanceId, amount, paymentDate, method, referenceNumber, notes, recordedBy, voided (never deleted) |
| `savingsTransactions` | 3 (read) / 4 (write) | familyId, goalId, type (`deposit`/`withdrawal`), amount, date, note, createdBy. Phase 3 reads it for the balance; Phase 4 writes it |
| `savingsGoals` | 4 | familyId, name, targetAmount, targetDate, notes, status (`active`/`archived`), savedAmount (kept in step with the transactions inside one Firestore transaction) |
| `budgets`, `savingsGoals` | 4 | savings tracked separately from expenses |
| `memberRequests` | 5+ | familyId, requesterMemberId/Name, receiverMemberId/Name, amount, kind (`need`/`loan`), reason, status (`pending`/`accepted`/`denied`/`cancelled`), repaymentDueDate, repaidAmount (kept in step with the repayments inside one Firestore transaction), decisionNote. Server-only: denied to every client by the rules |
| `memberRepayments` | 5+ | familyId, requestId, amount, date, note, voided, recordedBy. Server-only |

Passwords are never stored in Firestore — Firebase Authentication owns them.
**Phase 2 design calls**
* Categories are fixed lists in code (`lib/finance/categories.ts`), not collections: no extra reads. Records store the stable key.
* Transaction dates are calendar strings, not timestamps, so a payment "on the 5th" is on the 5th in every timezone
  and range queries are exact. "Today" is the household day in Asia/Manila (`lib/finance/dates.ts`).
* Lists load one month at a time (`?month=YYYY-MM`), which bounds every read; search and filters run on that month in the browser.
  The month queries need the composite indexes in `firestore.indexes.json` (`familyId` + date). Other queries use a single equality filter.
* **One calculation module**: `lib/finance/calc.ts`. Balance = opening + income - expenses - bill payments - savings.
  Bill payments are not expenses (no double count), unpaid bills never reduce cash, savings are separate.
* Bill status (paid / partly paid / unpaid / overdue) is *derived at read time* from the amounts and the due date; it is never stored, so nothing is auto-paid by the calendar.
* A payment is written in a Firestore transaction together with the instance's running total, so two simultaneous payments cannot overpay.
  A mistaken payment is *voided* (kept and flagged) rather than deleted.
* Permissions: any member records, edits and deletes **their own** income and expenses (the data layer enforces ownership, and that a
  member can only record for their own linked profile); admins manage everything. Bills and payments are admin-only to change, read-only for members.
* Recurring bills: created by the admin's "Generate <month> bills" button (idempotent) and when a bill is added (backfilled up to the current month). No scheduler.

## 3. Authentication and permission workflow

**No public registration.** There is no sign-up route. Accounts exist only if an administrator created them
(`createAccount` in `lib/data/accounts.ts`) or the one-time `npm run seed:admin` script ran.

1. **Login** (`loginAction`): username/email → email lookup (server) → Firebase Auth REST `signInWithPassword`
   (server, Web API key stays server-side) → profile must be `active` → Admin SDK `createSessionCookie` →
   `httpOnly`, `sameSite=lax`, `secure` (prod) cookie `ffm_session`. Wrong user and wrong password return the same message.
2. **Every request**: `getSessionUser()` (`lib/auth/dal.ts`) verifies the cookie **with revocation check**
   (catches disabled accounts and password resets) and loads the `users/{uid}` profile — the source of truth for
   role/status. `proxy.ts` only does an optimistic "has cookie?" redirect; it is not a security boundary.
3. **First login**: accounts created with a temporary password have `mustChangePassword = true`. `requireUser()`
   redirects to `/change-password` and every other page/action refuses until it's changed.
4. **Authorization**: `requirePermission()` (pages) / `authorizeAction()` (actions) check `lib/auth/roles.ts`.
   The acting user always comes from the verified session — never from form data. UI hides links; the server enforces.
5. **Deactivate** = Auth `disabled` + `revokeRefreshTokens` + `status: inactive`. Existing sessions fail on the next request.
6. **Guards**: can't change/deactivate/delete yourself; can't remove the last active administrator;
   admins must be demoted before deletion.
7. **Audit**: account and family-member changes write to `auditLogs` (never passwords or tokens).

Roles: **Administrator** (everything) and **Family Member** (view family finances, record own
income/expenses, own account). See `PERMISSIONS` in `lib/auth/roles.ts`.

## 4. Folder structure

```
src/
  app/
    (auth)/login, forgot-password     public pages
    (app)/…                           authenticated shell (sidebar) + modules
    change-password/                  forced-change screen (no sidebar)
  actions/                            Server Actions (thin: authorize → validate → service)
  components/{ui,common,layout,auth,users,family}
  lib/
    auth/      roles, session cookie, DAL guards, password generator
    data/      accounts, family-members, audit  (business logic + Firestore)
    firebase/  admin SDK init, Auth REST client
    validation/ zod schemas
    money.ts, env.ts, errors.ts
  proxy.ts                            optimistic cookie redirect
firestore.rules  firestore.indexes.json  firebase.json
scripts/seed-admin.ts
tests/   money (unit) · rules (emulator) · integration (emulator)
```

## 5. Firebase configuration needed

*Local development needs none* — emulators + a `demo-` project id. For a real deployment (still free):

1. Create a Firebase project (Spark plan). Enable **Authentication → Email/Password**.
2. Create a **Firestore** database (production mode); deploy `firestore.rules` and `firestore.indexes.json`.
3. Project settings → **Service accounts** → generate a private key → set `FIREBASE_PROJECT_ID`,
   `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`. Project settings → General → **Web API key** → `FIREBASE_WEB_API_KEY`.
4. Remove `FIREBASE_AUTH_EMULATOR_HOST` / `FIRESTORE_EMULATOR_HOST`. Set `FAMILY_ID`, then run `npm run seed:admin` once.
5. Host the Next app (e.g. Vercel Hobby) with the same environment variables.

## 6. Dashboard and reports (Phase 3)

* **Dashboard** (`lib/data/dashboard.ts`): one year of income, expenses and payments is loaded once; the period cards, the three
  charts and the lists are all derived from it. The opening balance and everything *before* the year come from Firestore
  **sum aggregations** (`lib/data/balance.ts`), so the cost stays a handful of reads however much history exists.
* **Available balance at the end of a period** = opening balance + income - expenses - bill payments - savings, all dated on or before that
  day (an opening-balance date, once Settings sets one, excludes older records). Unpaid bills are *as of today* and do not depend on the period.
* **Charts** use Recharts with the dataviz skill's validated categorical palette (`components/charts/chart-style.ts`): blue = income, orange = spending
  (expenses + bill payments), aqua = balance. Green and red are not used for series, because in this app they mean money in / money owed.
  Every chart has a text summary and a "View as table"; colour follows the category, never its rank; categories beyond the palette fold into grey.
* **Reports** (`lib/finance/reports.ts`) are pure builders: loaded records in, a table + summary out. The page and the CSV export render the *same*
  object, so they cannot disagree. Eight reports: income vs. expenses, all transactions, income, expenses, bills paid, unpaid bills, member contributions, annual summary.
* **CSV export** (`/reports/export`, a route handler) re-checks the session and the `reports:read` permission, takes the same query string as the page,
  writes money as exact decimals, and prefixes any text cell starting with `= + - @` with an apostrophe so a spreadsheet cannot run it as a formula.
* **Bounds**: report date ranges are capped at five years; a member filter drops bill payments (they belong to the household, not a person).
* Needs the composite indexes in `firestore.indexes.json` (including `billPayments` by familyId + voided + paymentDate, used by the aggregations).
