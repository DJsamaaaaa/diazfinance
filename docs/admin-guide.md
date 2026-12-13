# Diaz Finance: administrator guide

For the person who runs the household workspace. No technical knowledge needed after the app is set up.
Amounts are in pesos (₱). Dates are the Philippine calendar day.

## 1. First time

1. Open the site and sign in with the administrator account (username `admin`).
2. Open your account menu (your name, top right) and choose your account page, then use **Change password** to set one only you know.
3. Open **Settings** and set:
   - **Workspace name**: shown in the sidebar.
   - **Opening balance**: the money the household has on the day you start tracking.
   - **Counting starts on** (optional): records dated before this day are left out of the balance. Leave it empty to count everything.
4. Do this once. Do not change the opening balance later unless you are correcting a mistake: every balance depends on it.

## 2. Add the family

1. **Family Members**: add one profile per person (name, relationship). These are the names shown on income and expenses.
2. **User Management**: create a login for each person who needs one.
   - Choose **Family Member** for ordinary users. Use **Administrator** only for people who should manage everything.
   - **Link** the account to that person's family profile. A member cannot record anything until it is linked.
   - The app shows a **temporary password once**. Copy it and give it to the person **in person**. It cannot be shown again.
   - On first sign-in they are made to choose their own password.
3. A person who forgets their password can use **Forgot your password?** on the sign-in page. Or open their account and choose
   **Reset password** to get a new temporary password.
4. **Deactivate** an account to stop someone signing in (**Activate** turns it back on). It takes effect on their next click. Deactivating keeps their history.
   Use **Delete account** only for one made by mistake.

## 3. What each role can do

| | Administrator | Family Member |
|---|---|---|
| See dashboard, income, expenses, bills, savings, reports, notifications | yes | yes |
| Record or change **their own** income and expenses | yes | yes |
| Record or change **anyone's** income and expenses | yes | no |
| Bills (add, pay, void), savings goals and deposits | yes | view only |
| Add a bill or record a bill payment | yes, at once | yes, after admin approval |
| Send and answer money requests | yes (if linked to a profile) | yes (if linked to a profile) |
| See everyone's money requests | yes | only their own |
| Accounts, family profiles, settings, audit log | yes | no |

## 4. The monthly routine

Do this at the start of each month, and a few minutes whenever bills are paid.

1. **Bills → Generate [Month] bills** (for example "Generate December bills"): creates this month's recurring bills (rent, internet and so on). It is safe to press again; it never makes duplicates.
2. When a bill is paid, press **Pay** on it and enter the amount and date. Partial payments are fine. You cannot pay more than is owed.
3. Everyone records their own **income** and **expenses** as they happen. Admin can add for others.
4. **Savings**: deposit or withdraw from a goal when money moves. Savings are not expenses.
5. At month end, open **Dashboard** (month view) and **Reports**. **Export to CSV** if you want a spreadsheet.
6. Glance at **Notifications** (the bell): overdue bills, bills due within 7 days, and recent payments.

**Bills added by family members:** they appear at the top of **Bills** under **Waiting for your approval**, and in Notifications.
**Approve** adds the bill; **Reject** (with an optional reason) discards it. Until then it counts for nothing. To change a detail,
approve it and then edit the bill.

**Payments by family members** wait in the same list. Nothing counts as paid, and the balance does not change, until you **Approve**.
Check the money was really paid before you approve. A payment approved by mistake can still be voided from the bill's **History**.

**Not enough balance:** an expense, bill payment or savings deposit larger than the available balance is refused. Set the
opening balance in **Settings**, or record income first. Deleting income can still leave the balance below zero.

## 5. Fixing mistakes

- **Wrong income or expense**: edit or delete it. The audit log keeps a record of the change.
- **Wrong bill payment**: **void** it. It stops counting and the bill shows as owing again. Then record the right one.
- **A deposit that was already partly withdrawn** cannot be undone. Record a correcting withdrawal instead.
- **A goal with history** cannot be deleted. **Archive** it. Archived goals still count in total savings.
- Records cannot be dated in the future.

## 6. Money requests between family members

Family members can ask each other for money on the **Requests** page (on a phone it is under **More**).

- The person asking chooses the kind: **Important need** (a gift, nothing to pay back) or **Needs repayment**.
- The person asked sees the kind and can **Accept** or **Deny**. For a repayment request they also choose the **pay-back date**.
- The person who asked sees the answer and, for a loan, the date. It appears on **their** Dashboard under **Your money requests**
  (what they owe, the next date, what they have paid back). The lender sees what is owed to them.
- The person who lent the money presses **Record repayment** when paid back. Part payments are fine; more than is owed is refused.
  A mistaken repayment can be voided under **Repayments**.
- The person who asked can **Cancel** a request nobody has answered yet. Requests do not expire.
- The administrator can see every request (the **Everyone** tab) and can record or void repayments, but cannot answer someone else's request.
- Both people need a login linked to a family profile (see section 2).
- These requests do **not** change the household's available balance: the money stays inside the family.

## 7. Checking who did what

**Audit Logs** (admin only) lists every change, newest first: who, what, when. Filter by person, area and dates.
Sign-ins, password resets and every money change are recorded. Nothing in the log can be edited.

## 8. Keeping it safe

- Never share the administrator password. Give each person their own account.
- Hand over temporary passwords in person, not by chat.
- Deactivate accounts of people who no longer need access.
- Sign out on shared devices.
- Sign-ins are limited: after several wrong tries Firebase asks the person to wait a few minutes. That is normal, not a fault.
- If something looks wrong ("This page could not load"), press **Try again**. If it keeps happening, note the **Reference** code shown
  on the page and give it to whoever looks after the app.

## 9. Limits to know about

- Recurring bills are made by pressing **Generate [Month] bills**, not automatically.
- No receipt uploads.
- Lists show one month at a time.
- Notifications are worked out when you open the page, so they vanish once the bill is paid.
