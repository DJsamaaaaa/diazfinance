# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
A single private household. One Administrator owns and runs the system (creates every account, manages bills, reviews reports). Family Members sign in with credentials the Administrator gives them, record their own income and expenses, and check the family's financial position. Used on phones and desktops, often in short check-ins.

## Product Purpose
Diaz Finance gives a household one trustworthy place to see total income, expenses, bills due and paid, savings, and the balance actually available. Success is that anyone in the family can answer "what came in, what went out, what's due, what's left?" accurately and at a glance. Currency is the Philippine peso (₱); money is stored as integer centavos.

## Positioning
Private, invite-only, administrator-controlled: no public sign-up exists, and every permission is enforced on the server. It is a family ledger, not a banking or payments product.

## Operating Context
Next.js (App Router) with Firebase Auth and Firestore on the free Spark plan; hosting later on Vercel. Administrator sidebar: Dashboard, Income, Expenses, Bills, Savings, Family Members, User Management, Reports, Audit Logs, Settings. Family Member sidebar: the same minus User Management, Audit Logs and Settings, plus My Account. Phase 1 (auth, RBAC, user and family-member management) is built; income, expenses, bills, dashboard, reports, savings, audit viewer and settings come in later phases.

## Capabilities and Constraints
- No public registration; only the Administrator creates accounts.
- Positive money is green; negative balances and overdue bills are red.
- Money is integer centavos, never floats.
- Not implemented (needs the paid Firebase plan): scheduled recurring-bill generation, receipt uploads, Firebase App Hosting.

## Brand Commitments
Product name: "Diaz Finance". The name, logo and copy of the visual reference ("Dilocash") are not part of this product and must not be copied.

## Evidence on Hand
No testimonials, customer counts or statistics exist. The reference's "1.24M World Active User" style claims must not be reproduced.

## Product Principles
- Accuracy and legibility of money outrank decoration.
- Permissions are real, not cosmetic: the interface shows only what a role may do.
- Private by default; nothing public-facing.
- A family member should never need training to find what's due.

## Accessibility & Inclusion
WCAG AA contrast, visible focus, keyboard-operable dialogs and menus, usable on small phones.
