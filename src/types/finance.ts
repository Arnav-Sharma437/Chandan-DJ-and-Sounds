export type DbAdvanceEntrySource = "Employee Request" | "Admin Direct";
export type DbAdvanceStatus =
  | "Pending"
  | "Approved"
  | "Rejected"
  | "Partially Recovered"
  | "Settled";

export type DbSalaryStatus = "Pending" | "Partial" | "Paid";
export type DbPaymentMode = "Cash" | "UPI";

export interface FinanceEmployeeOption {
  id: string;
  profile_id: string | null;
  employee_code: string;
  full_name: string;
  employee_type: "Salary" | "Daily Wages";
  monthly_salary: number | null;
  daily_wage: number | null;
  status: "Active" | "Inactive";
}

export interface DbAdvanceRecovery {
  id: string;
  advance_id: string;
  employee_id: string;
  salary_payment_id: string | null;
  recovered_amount: number;
  recovery_date: string;
  notes: string | null;
  recorded_by: string;
  created_at: string;
}

export interface DbAdvancePayment {
  id: string;
  employee_id: string;
  entry_source: DbAdvanceEntrySource;
  requested_amount: number;
  approved_amount: number | null;
  recovered_amount: number;
  advance_date: string;
  reason: string;
  status: DbAdvanceStatus;
  reviewed_by: string | null;
  reviewed_at: string | null;
  admin_remarks: string | null;
  created_at: string;
  updated_at: string;
  employee: {
    id: string;
    profile_id: string | null;
    employee_code: string;
    full_name: string;
  } | null;
  advance_recoveries: DbAdvanceRecovery[];
}

export interface DbSalaryTransaction {
  id: string;
  salary_payment_id: string;
  employee_id: string;
  amount: number;
  payment_date: string;
  payment_mode: DbPaymentMode;
  reference_note: string | null;
  recorded_by: string;
  created_at: string;
}

export interface DbSalaryPayment {
  id: string;
  employee_id: string;
  salary_month: string;
  employee_type_snapshot: "Salary" | "Daily Wages";
  base_rate_snapshot: number;
  working_days: number;
  daily_earnings_total?: number;
  night_duty_payment: number;
  petrol_allowance: number;
  approved_expenses_total?: number;
  advance_deduction: number;
  fine_deduction: number;
  final_salary: number;
  paid_amount: number;
  pending_amount: number;
  status: DbSalaryStatus;
  remarks: string | null;
  processed_by: string;
  created_at: string;
  updated_at: string;
  employee: {
    id: string;
    profile_id: string | null;
    employee_code: string;
    full_name: string;
  } | null;
  salary_transactions: DbSalaryTransaction[];
}

export type DbExpenseStatus = "Pending" | "Approved" | "Rejected";

export interface DbEmployeeExpense {
  id: string;
  employee_id: string;
  expense_date: string;
  amount: number;
  description: string;
  receipt_url: string | null;
  status: DbExpenseStatus;
  reviewed_by: string | null;
  reviewed_at: string | null;
  admin_remarks: string | null;
  created_at: string;
  updated_at: string;
  employee?: {
    id: string;
    profile_id: string | null;
    full_name: string;
  } | null;
}

export type DbDailyBookEntryType = "Income" | "Expense";
export type DbDailyBookDirection = "Received" | "Given";
export type DbDailyBookPaymentMode = "Cash" | "UPI" | "Bank";

export interface DbDailyBookEntry {
  id: string;
  entry_date: string;
  entry_type: DbDailyBookEntryType;
  payment_direction: DbDailyBookDirection;
  category: string;
  amount: number;
  payment_mode: DbDailyBookPaymentMode;
  receipt_url: string | null;
  description: string | null;
  recorded_by: string;
  created_at: string;
  updated_at: string;
}
