# Diaz Finance

Private household finance tracker (₱). Next.js 16 · TypeScript · Tailwind · shadcn/ui · Firebase Auth + Firestore.
Runs on Firebase's free plan. Design and data model: [docs/architecture.md](docs/architecture.md).

**Status:** Phase 1 (foundation, auth/RBAC, user & family-member management, security rules) and
Phase 2 (income, expenses, bills with partial payments, recurring bill generation, balance calculation logic) and
Phase 3 (dashboard with charts, eight reports, CSV export) and
Phase 4 (savings goals, audit-log viewer, in-app notifications, settings) are built and tested.
Phase 5 (error pages, security headers, security and permission tests, index test, admin guide) and member money requests (borrow / lend, with repayments) are built; only the Vercel deployment is left.
Admin guide: [docs/admin-guide.md](docs/admin-guide.md).

## Run locally (no Firebase account needed)

Requires Node 20+ and Java 21+ (for the emulators).

```bash
npm install
npm run emulators        # terminal 1 — Auth + Firestore emulators (data persists in .emulator-data)
npm run seed:admin       # once — creates the admin from ADMIN_* in .env.local
npm run dev              # terminal 2 — http://localhost:3000
```

Dev admin (from `.env.local`): username `admin`, password from `ADMIN_PASSWORD`. Use your own strong password, never a shared example one.

## Tests

```bash
npm test                 # unit (money maths)
npm run test:rules       # Firestore security rules, in the emulator
npm run test:integration # account service vs. Auth+Firestore emulators
npm run test:all
```

The `test:*` emulator scripts start and stop the emulators themselves.

## Key rules

* Only an administrator can create accounts; there is no registration page.
* All permissions are enforced on the server. Firestore rules additionally block every client write.
* Money is integer centavos. Passwords live only in Firebase Auth.
