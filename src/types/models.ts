export type AccountStatus = "active" | "inactive";

export type UserRecord = {
  uid: string;
  familyId: string;
  fullName: string;
  username: string;
  email: string;
  role: "admin" | "member";
  status: AccountStatus;
  mustChangePassword: boolean;
  familyMemberId: string | null;
  createdAt: string; // ISO
  updatedAt: string; // ISO
  createdBy: string | null;
};

export type FamilyMemberRecord = {
  id: string;
  familyId: string;
  fullName: string;
  relationship: string;
  phone: string;
  email: string;
  status: AccountStatus;
  userId: string | null;
  createdAt: string;
  updatedAt: string;
};

export type SessionUser = {
  uid: string;
  familyId: string;
  fullName: string;
  username: string;
  email: string;
  role: "admin" | "member";
  mustChangePassword: boolean;
  familyMemberId: string | null;
};

// ---- Phase 2: financial records -------------------------------------------
// Money is integer centavos. Transaction dates are "YYYY-MM-DD" calendar dates.

export type TransactionBase = {
  id: string;
  familyId: string;
  /** Centavos, always > 0. */
  amount: number;
  /** "YYYY-MM-DD". */
  date: string;
  description: string;
  createdBy: string;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
};

export type IncomeRecord = TransactionBase & {
  familyMemberId: string;
  category: string;
};

export type ExpenseRecord = TransactionBase & {
  name: string;
  category: string;
  /** Family member who paid. */
  paidBy: string;
};

export type BillRecurrence = "monthly" | "once";

/** A bill definition. What is owed in a given month is a BillInstanceRecord. */
export type BillRecord = {
  id: string;
  familyId: string;
  name: string;
  category: string;
  expectedAmount: number;
  recurrence: BillRecurrence;
  /** Monthly bills: day of month the bill falls due (31 clamps to month end). */
  dueDay: number | null;
  /** First month this bill applies ("YYYY-MM") for monthly; the due month for one-time. */
  startMonth: string;
  /** One-time bills: the due date. */
  dueDate: string | null;
  assignedMemberId: string | null;
  description: string;
  active: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
};

/** What is owed for one bill in one month. paidAmount is the sum of non-voided payments. */
export type BillInstanceRecord = {
  id: string;
  familyId: string;
  billId: string;
  name: string;
  category: string;
  /** Due month, "YYYY-MM". */
  month: string;
  dueDate: string;
  expectedAmount: number;
  paidAmount: number;
  assignedMemberId: string | null;
  /** True once paidAmount >= expectedAmount. Lets us query what is still owed. */
  settled: boolean;
  createdAt: string;
  updatedAt: string;
};

export type BillPaymentRecord = {
  id: string;
  familyId: string;
  billInstanceId: string;
  billId: string;
  amount: number;
  paymentDate: string;
  method: string;
  referenceNumber: string;
  notes: string;
  recordedBy: string;
  recordedByName: string;
  voided: boolean;
  createdAt: string;
};

// ---- Phase 4: savings, settings, audit -------------------------------------

export type SavingsGoalStatus = "active" | "archived";

/** A savings goal. `savedAmount` is kept equal to deposits minus withdrawals by the data layer. */
export type SavingsGoalRecord = {
  id: string;
  familyId: string;
  name: string;
  /** Centavos, always > 0. */
  targetAmount: number;
  /** "YYYY-MM-DD" or null for an open-ended goal. */
  targetDate: string | null;
  notes: string;
  status: SavingsGoalStatus;
  /** Centavos set aside so far (deposits - withdrawals), never negative. */
  savedAmount: number;
  createdBy: string;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
};

export type SavingsMoveType = "deposit" | "withdrawal";

export type SavingsTransactionRecord = {
  id: string;
  familyId: string;
  goalId: string;
  type: SavingsMoveType;
  amount: number;
  date: string;
  note: string;
  createdBy: string;
  createdByName: string;
  createdAt: string;
};

export type FinancialSettings = {
  workspaceName: string;
  /** Centavos. */
  openingBalance: number;
  /** Records dated before this are left out of the balance. Null = count everything. */
  openingBalanceDate: string | null;
};

export type AuditEntry = {
  id: string;
  userId: string;
  userName: string;
  action: string;
  module: string;
  description: string;
  targetId: string | null;
  createdAt: string;
};

// ---- Member requests (borrow / lend between family members) ------------------

/** "need": an important need, nothing is paid back. "loan": must be paid back. */
export type RequestKind = "need" | "loan";
export type RequestStatus = "pending" | "accepted" | "denied" | "cancelled";

export type MemberRequestRecord = {
  id: string;
  familyId: string;
  /** Family member profile of the person asking for money (the borrower). */
  requesterMemberId: string;
  requesterName: string;
  /** Family member profile of the person asked (the lender). */
  receiverMemberId: string;
  receiverName: string;
  /** Centavos. */
  amount: number;
  kind: RequestKind;
  reason: string;
  status: RequestStatus;
  /** Loans only: set by the receiver when accepting. */
  repaymentDueDate: string | null;
  /** Loans only: running total of non-voided repayments (centavos). */
  repaidAmount: number;
  decisionNote: string;
  decidedAt: string | null;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
};

export type MemberRepaymentRecord = {
  id: string;
  familyId: string;
  requestId: string;
  amount: number;
  date: string;
  note: string;
  voided: boolean;
  recordedBy: string;
  recordedByName: string;
  createdAt: string;
};

// ---- Bills added by family members, waiting for the administrator -----------

export type BillRequestStatus = "pending" | "approved" | "rejected" | "cancelled";

export type BillRequestRecord = {
  id: string;
  familyId: string;
  name: string;
  category: string;
  /** Centavos. */
  expectedAmount: number;
  recurrence: BillRecurrence;
  /** First (monthly) or only (one-time) due date. */
  dueDate: string;
  assignedMemberId: string | null;
  description: string;
  status: BillRequestStatus;
  requestedBy: string;
  requestedByName: string;
  decisionNote: string;
  decidedByName: string;
  decidedAt: string | null;
  /** The real bill, once approved. */
  billId: string | null;
  createdAt: string;
};

/** A payment a family member says they made; it counts only once the administrator approves it. */
export type PaymentRequestRecord = {
  id: string;
  familyId: string;
  instanceId: string;
  billName: string;
  amount: number;
  paymentDate: string;
  method: string;
  referenceNumber: string;
  notes: string;
  status: BillRequestStatus;
  requestedBy: string;
  requestedByName: string;
  decisionNote: string;
  decidedByName: string;
  decidedAt: string | null;
  createdAt: string;
};
