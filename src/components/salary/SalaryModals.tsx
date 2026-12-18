"use client";

import { useState, type FormEvent } from "react";
import { AlertCircle, X } from "lucide-react";
import { Badge, Button } from "@/components/ui";
import { formatINR } from "@/lib/format";
import type {
  DbPaymentMode,
  DbSalaryPayment,
  FinanceEmployeeOption,
} from "@/types/finance";

interface SalaryFormModalProps {
  open: boolean;
  mode: "create" | "edit";
  defaultMonth: string;
  initialRecord?: DbSalaryPayment | null;
  employees: FinanceEmployeeOption[];
  outstandingAdvanceByEmployee?: Record<string, number>;
  autoComputeFor?: (
    employeeId: string,
    monthStr: string
  ) => {
    workingDays: number;
    dailyEarningsTotal: number;
    nightDutyPayment: number;
    petrolAllowance: number;
    approvedExpensesTotal: number;
    fineDeduction: number;
    advanceDeduction: number;
    suggestedFinalSalary: number;
  };
  onClose: () => void;
  onSubmit: (values: {
    employee_id: string;
    salary_month: string;
    employee_type_snapshot: "Salary" | "Daily Wages";
    base_rate_snapshot: number;
    working_days: number;
    daily_earnings_total: number;
    night_duty_payment: number;
    petrol_allowance: number;
    approved_expenses_total: number;
    advance_deduction: number;
    fine_deduction: number;
    final_salary: number;
    remarks: string;
  }) => Promise<void>;
}

export function SalaryFormModal({
  open,
  mode,
  defaultMonth,
  initialRecord,
  employees,
  outstandingAdvanceByEmployee = {},
  autoComputeFor,
  onClose,
  onSubmit,
}: SalaryFormModalProps) {
  const firstActive =
    employees.find((e) => e.status === "Active") ?? employees[0];

  const [employeeId, setEmployeeId] = useState(
    mode === "edit" && initialRecord
      ? initialRecord.employee_id
      : firstActive?.id ?? ""
  );
  const [salaryMonth, setSalaryMonth] = useState(
    mode === "edit" && initialRecord
      ? initialRecord.salary_month.slice(0, 7)
      : defaultMonth
  );
  const initialComputed =
    mode === "create" && firstActive?.id && autoComputeFor
      ? autoComputeFor(firstActive.id, defaultMonth)
      : null;

  const [workingDays, setWorkingDays] = useState(
    mode === "edit" && initialRecord
      ? String(initialRecord.working_days)
      : String(initialComputed?.workingDays ?? 0)
  );
  const [dailyEarningsTotal, setDailyEarningsTotal] = useState(
    mode === "edit" && initialRecord
      ? String(initialRecord.daily_earnings_total ?? 0)
      : String(initialComputed?.dailyEarningsTotal ?? 0)
  );
  const [nightDutyPayment, setNightDutyPayment] = useState(
    mode === "edit" && initialRecord
      ? String(initialRecord.night_duty_payment)
      : String(initialComputed?.nightDutyPayment ?? 0)
  );
  const [petrolAllowance, setPetrolAllowance] = useState(
    mode === "edit" && initialRecord
      ? String(initialRecord.petrol_allowance)
      : String(initialComputed?.petrolAllowance ?? 0)
  );
  const [approvedExpensesTotal, setApprovedExpensesTotal] = useState(
    mode === "edit" && initialRecord
      ? String(initialRecord.approved_expenses_total ?? 0)
      : String(initialComputed?.approvedExpensesTotal ?? 0)
  );
  const [advanceDeduction, setAdvanceDeduction] = useState(
    mode === "edit" && initialRecord
      ? String(initialRecord.advance_deduction)
      : String(
          initialComputed?.advanceDeduction ??
            outstandingAdvanceByEmployee[firstActive?.id ?? ""] ??
            0
        )
  );
  const [fineDeduction, setFineDeduction] = useState(
    mode === "edit" && initialRecord
      ? String(initialRecord.fine_deduction)
      : String(initialComputed?.fineDeduction ?? 0)
  );
  const [finalSalary, setFinalSalary] = useState(
    mode === "edit" && initialRecord
      ? String(initialRecord.final_salary)
      : initialComputed
        ? String(initialComputed.suggestedFinalSalary)
        : ""
  );
  const [remarks, setRemarks] = useState(
    mode === "edit" && initialRecord ? initialRecord.remarks ?? "" : ""
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const selectedEmployee = employees.find((e) => e.id === employeeId);
  const snapshotType =
    mode === "edit" && initialRecord
      ? initialRecord.employee_type_snapshot
      : selectedEmployee?.employee_type ?? "Salary";
  const snapshotRate =
    mode === "edit" && initialRecord
      ? initialRecord.base_rate_snapshot
      : selectedEmployee?.employee_type === "Salary"
        ? Number(selectedEmployee.monthly_salary ?? 0)
        : Number(selectedEmployee?.daily_wage ?? 0);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    if (!employeeId) {
      setError("Please select an employee.");
      return;
    }
    if (!salaryMonth) {
      setError("Salary month is required.");
      return;
    }

    const parsedFinal = Number(finalSalary);
    if (
      finalSalary.trim() === "" ||
      Number.isNaN(parsedFinal) ||
      parsedFinal < 0
    ) {
      setError("Please enter a valid non-negative Final Salary manually.");
      return;
    }

    if (
      mode === "edit" &&
      initialRecord &&
      parsedFinal < Number(initialRecord.paid_amount)
    ) {
      setError(
        `Final salary cannot be less than already paid amount (${formatINR(initialRecord.paid_amount)}).`
      );
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({
        employee_id: employeeId,
        salary_month: `${salaryMonth}-01`,
        employee_type_snapshot: snapshotType,
        base_rate_snapshot: snapshotRate,
        working_days: Math.max(0, Number(workingDays) || 0),
        daily_earnings_total: Math.max(0, Number(dailyEarningsTotal) || 0),
        night_duty_payment: Math.max(0, Number(nightDutyPayment) || 0),
        petrol_allowance: Math.max(0, Number(petrolAllowance) || 0),
        approved_expenses_total: Math.max(
          0,
          Number(approvedExpensesTotal) || 0
        ),
        advance_deduction: Math.max(0, Number(advanceDeduction) || 0),
        fine_deduction: Math.max(0, Number(fineDeduction) || 0),
        final_salary: parsedFinal,
        remarks: remarks.trim(),
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save salary record."
      );
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-border bg-surface shadow-2xl">
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-foreground">
              {mode === "create"
                ? "Create Monthly Salary Record"
                : "Update Salary Record"}
            </h2>
            <p className="text-xs text-muted-foreground">
              Admin manually enters Final Salary. Rate snapshot is preserved for
              historical accuracy.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Employee *
              </label>
              <select
                required
                disabled={mode === "edit"}
                value={employeeId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setEmployeeId(nextId);
                  if (mode === "create") {
                    if (autoComputeFor) {
                      const c = autoComputeFor(nextId, salaryMonth);
                      setWorkingDays(String(c.workingDays));
                      setDailyEarningsTotal(String(c.dailyEarningsTotal));
                      setNightDutyPayment(String(c.nightDutyPayment));
                      setPetrolAllowance(String(c.petrolAllowance));
                      setApprovedExpensesTotal(String(c.approvedExpensesTotal));
                      setFineDeduction(String(c.fineDeduction));
                      setAdvanceDeduction(String(c.advanceDeduction));
                      setFinalSalary(String(c.suggestedFinalSalary));
                    } else {
                      setAdvanceDeduction(
                        String(outstandingAdvanceByEmployee[nextId] ?? 0)
                      );
                    }
                  }
                }}
                className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground disabled:opacity-60 focus:border-brand focus:outline-none"
              >
                <option value="" disabled>
                  Select employee...
                </option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.full_name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Salary Month *
              </label>
              <input
                type="month"
                required
                disabled={mode === "edit"}
                value={salaryMonth}
                onChange={(e) => {
                  const nextM = e.target.value;
                  setSalaryMonth(nextM);
                  if (mode === "create" && autoComputeFor && employeeId) {
                    const c = autoComputeFor(employeeId, nextM);
                    setWorkingDays(String(c.workingDays));
                    setDailyEarningsTotal(String(c.dailyEarningsTotal));
                    setNightDutyPayment(String(c.nightDutyPayment));
                    setPetrolAllowance(String(c.petrolAllowance));
                    setApprovedExpensesTotal(String(c.approvedExpensesTotal));
                    setFineDeduction(String(c.fineDeduction));
                    setAdvanceDeduction(String(c.advanceDeduction));
                    setFinalSalary(String(c.suggestedFinalSalary));
                  }
                }}
                className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground disabled:opacity-60 focus:border-brand focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface-elevated/60 px-4 py-2.5 text-xs">
            <span className="text-muted-foreground">
              Rate Snapshot:{" "}
              <strong className="text-foreground">{snapshotType}</strong>
            </span>
            <span className="font-semibold text-violet-700">
              {formatINR(snapshotRate)}{" "}
              {snapshotType === "Salary" ? "/ month" : "/ day"}
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Working Days
              </label>
              <input
                type="number"
                min="0"
                step="0.5"
                value={workingDays}
                onChange={(e) => setWorkingDays(e.target.value)}
                className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground focus:border-brand focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Night Duty Payment (₹)
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={nightDutyPayment}
                onChange={(e) => setNightDutyPayment(e.target.value)}
                className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground focus:border-brand focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Petrol Allowance (₹)
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={petrolAllowance}
                onChange={(e) => setPetrolAllowance(e.target.value)}
                className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground focus:border-brand focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Daily Wage Earnings (₹)
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={dailyEarningsTotal}
                onChange={(e) => setDailyEarningsTotal(e.target.value)}
                className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground focus:border-brand focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Approved Expenses (₹)
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={approvedExpensesTotal}
                onChange={(e) => setApprovedExpensesTotal(e.target.value)}
                className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground focus:border-brand focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Advance Deduction (₹)
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={advanceDeduction}
                onChange={(e) => setAdvanceDeduction(e.target.value)}
                className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground focus:border-brand focus:outline-none"
              />
              {(() => {
                const currentOutstanding =
                  outstandingAdvanceByEmployee[employeeId] ?? 0;
                const deducting = Math.max(0, Number(advanceDeduction) || 0);
                const remainingAfter =
                  mode === "create"
                    ? Math.max(0, currentOutstanding - deducting)
                    : currentOutstanding;
                return (
                  <p className="text-[11px] text-muted-foreground">
                    Approved Adv: {formatINR(currentOutstanding)} &bull;{" "}
                    <span className="font-semibold text-amber-700">
                      Remaining: {formatINR(remainingAfter)}
                    </span>
                  </p>
                );
              })()}
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Uniform Fine Deduction (₹)
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={fineDeduction}
                onChange={(e) => setFineDeduction(e.target.value)}
                className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground focus:border-brand focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-violet-700">
                Final Salary (Manual ₹) *
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                required
                value={finalSalary}
                onChange={(e) => setFinalSalary(e.target.value)}
                placeholder="22500"
                className="h-10 w-full rounded-lg border border-brand/50 bg-surface-elevated px-3 text-sm font-semibold text-foreground focus:border-brand focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">
              Remarks (Optional)
            </label>
            <input
              type="text"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Optional payroll notes"
              className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground focus:border-brand focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2.5 border-t border-border pt-4">
            <Button
              variant="secondary"
              size="sm"
              onClick={onClose}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={submitting}>
              {submitting
                ? "Saving..."
                : mode === "create"
                  ? "Create Salary Record"
                  : "Save Changes"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface RecordPaymentModalProps {
  salary: DbSalaryPayment | null;
  defaultDate: string;
  onClose: () => void;
  onPay: (
    salary: DbSalaryPayment,
    amount: number,
    paymentDate: string,
    paymentMode: DbPaymentMode,
    referenceNote: string
  ) => Promise<void>;
}

export function RecordPaymentModal({
  salary,
  defaultDate,
  onClose,
  onPay,
}: RecordPaymentModalProps) {
  const [amount, setAmount] = useState(
    salary && Number(salary.pending_amount) > 0
      ? String(salary.pending_amount)
      : ""
  );
  const [paymentDate, setPaymentDate] = useState(defaultDate);
  const [paymentMode, setPaymentMode] = useState<DbPaymentMode>("Cash");
  const [referenceNote, setReferenceNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!salary) return null;

  const pending = Number(salary.pending_amount);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    const parsed = Number(amount);
    if (amount.trim() === "" || Number.isNaN(parsed) || parsed <= 0) {
      setError("Payment amount must be greater than zero.");
      return;
    }
    if (parsed > pending) {
      setError(
        `Payment (${formatINR(parsed)}) cannot exceed pending balance (${formatINR(pending)}).`
      );
      return;
    }
    if (!paymentDate) {
      setError("Payment date is required.");
      return;
    }

    setSubmitting(true);
    try {
      await onPay(
        salary,
        parsed,
        paymentDate,
        paymentMode,
        referenceNote.trim()
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to record payment."
      );
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-border bg-surface shadow-2xl">
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-foreground">
              Record Salary Payment &amp; History
            </h2>
            <p className="text-xs text-muted-foreground">
              {salary.employee?.full_name} · {salary.salary_month.slice(0, 7)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-5 p-6">
          <div className="grid grid-cols-3 gap-3 rounded-xl border border-border bg-surface-elevated/60 p-3.5 text-center text-xs">
            <div>
              <p className="text-muted-foreground">Final Salary</p>
              <p className="mt-0.5 text-sm font-bold text-foreground">
                {formatINR(salary.final_salary)}
              </p>
            </div>
            <div>
              <p className="text-muted-foreground">Paid</p>
              <p className="mt-0.5 text-sm font-bold text-emerald-700">
                {formatINR(salary.paid_amount)}
              </p>
            </div>
            <div>
              <p className="text-muted-foreground">Pending</p>
              <p className="mt-0.5 text-sm font-bold text-amber-700">
                {formatINR(pending)}
              </p>
            </div>
          </div>

          {pending > 0 && (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-800">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                  <span>{error}</span>
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted-foreground">
                    Amount (₹) *
                  </label>
                  <input
                    type="number"
                    min="1"
                    max={pending}
                    step="0.01"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground focus:border-brand focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted-foreground">
                    Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={paymentDate}
                    onChange={(e) => setPaymentDate(e.target.value)}
                    className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground focus:border-brand focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted-foreground">
                    Mode *
                  </label>
                  <select
                    value={paymentMode}
                    onChange={(e) =>
                      setPaymentMode(e.target.value as DbPaymentMode)
                    }
                    className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground focus:border-brand focus:outline-none"
                  >
                    <option value="Cash">Cash</option>
                    <option value="UPI">UPI</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">
                  Reference Note (Optional)
                </label>
                <input
                  type="text"
                  value={referenceNote}
                  onChange={(e) => setReferenceNote(e.target.value)}
                  placeholder="UPI Ref / Cash voucher"
                  className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground focus:border-brand focus:outline-none"
                />
              </div>

              <div className="flex justify-end">
                <Button type="submit" size="sm" disabled={submitting}>
                  {submitting ? "Processing..." : "Record Payment via RPC"}
                </Button>
              </div>
            </form>
          )}

          <div className="space-y-2 border-t border-border pt-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Transaction History ({salary.salary_transactions.length})
            </p>
            {salary.salary_transactions.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                No payment transactions recorded yet.
              </p>
            ) : (
              <div className="space-y-2">
                {salary.salary_transactions.map((tx) => (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between rounded-lg border border-border bg-surface-elevated/60 px-3 py-2 text-xs"
                  >
                    <div>
                      <p className="font-mono text-foreground">
                        {tx.payment_date} ·{" "}
                        <span className="text-violet-700">
                          {tx.payment_mode}
                        </span>
                      </p>
                      {tx.reference_note && (
                        <p className="text-muted-foreground">
                          {tx.reference_note}
                        </p>
                      )}
                    </div>
                    <Badge variant="success">{formatINR(tx.amount)}</Badge>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
