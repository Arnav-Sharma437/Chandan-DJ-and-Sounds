"use client";

import { useState, type FormEvent } from "react";
import { AlertCircle, Check, X } from "lucide-react";
import { Badge, Button } from "@/components/ui";
import { formatINR } from "@/data/mockData";
import type { DbAdvancePayment, FinanceEmployeeOption } from "@/types/finance";

interface DirectAdvanceModalProps {
  open: boolean;
  defaultDate: string;
  employees: FinanceEmployeeOption[];
  onClose: () => void;
  onSubmit: (values: {
    employee_id: string;
    amount: number;
    advance_date: string;
    reason: string;
    admin_remarks: string;
  }) => Promise<void>;
}

export function DirectAdvanceModal({
  open,
  defaultDate,
  employees,
  onClose,
  onSubmit,
}: DirectAdvanceModalProps) {
  const activeEmployees = employees.filter((e) => e.status === "Active");
  const [employeeId, setEmployeeId] = useState(activeEmployees[0]?.id ?? "");
  const [amount, setAmount] = useState("");
  const [advanceDate, setAdvanceDate] = useState(defaultDate);
  const [reason, setReason] = useState("");
  const [adminRemarks, setAdminRemarks] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    const parsed = Number(amount);
    if (!employeeId) {
      setError("Please select an employee.");
      return;
    }
    if (amount.trim() === "" || Number.isNaN(parsed) || parsed <= 0) {
      setError("Advance amount must be greater than zero.");
      return;
    }
    if (!advanceDate) {
      setError("Advance date is required.");
      return;
    }
    if (!reason.trim()) {
      setError("Reason is required.");
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({
        employee_id: employeeId,
        amount: parsed,
        advance_date: advanceDate,
        reason: reason.trim(),
        admin_remarks: adminRemarks.trim(),
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to record advance."
      );
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl border border-border bg-surface shadow-2xl">
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-foreground">
              Add Direct Advance
            </h2>
            <p className="text-xs text-muted-foreground">
              Record an immediate Admin-approved advance for an employee.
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
            <div className="flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">
              Employee *
            </label>
            <select
              required
              value={employeeId}
              onChange={(e) => setEmployeeId(e.target.value)}
              className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground focus:border-brand focus:outline-none"
            >
              <option value="" disabled>
                Select employee...
              </option>
              {activeEmployees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.full_name} ({emp.employee_code})
                </option>
              ))}
            </select>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Amount (₹) *
              </label>
              <input
                type="number"
                min="1"
                step="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="3000"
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
                value={advanceDate}
                onChange={(e) => setAdvanceDate(e.target.value)}
                className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground focus:border-brand focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">
              Reason *
            </label>
            <input
              type="text"
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Medical / travel / personal emergency"
              className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground focus:border-brand focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">
              Admin Remarks (Optional)
            </label>
            <input
              type="text"
              value={adminRemarks}
              onChange={(e) => setAdminRemarks(e.target.value)}
              placeholder="Optional note"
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
              {submitting ? "Saving..." : "Record Advance"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface ReviewAdvanceModalProps {
  advance: DbAdvancePayment | null;
  onClose: () => void;
  onDecision: (
    advance: DbAdvancePayment,
    decision: "Approved" | "Rejected",
    approvedAmount: number,
    adminRemarks: string
  ) => Promise<void>;
}

export function ReviewAdvanceModal({
  advance,
  onClose,
  onDecision,
}: ReviewAdvanceModalProps) {
  const [approvedAmount, setApprovedAmount] = useState(
    advance ? String(advance.requested_amount) : ""
  );
  const [adminRemarks, setAdminRemarks] = useState("");
  const [confirmReject, setConfirmReject] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!advance) return null;

  const handleApprove = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    const parsed = Number(approvedAmount);
    if (approvedAmount.trim() === "" || Number.isNaN(parsed) || parsed <= 0) {
      setError("Approved amount must be greater than zero.");
      return;
    }

    setSubmitting(true);
    try {
      await onDecision(advance, "Approved", parsed, adminRemarks.trim());
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to approve advance."
      );
      setSubmitting(false);
    }
  };

  const handleReject = async () => {
    setError(null);
    setSubmitting(true);
    try {
      await onDecision(advance, "Rejected", 0, adminRemarks.trim());
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to reject advance."
      );
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl border border-border bg-surface shadow-2xl">
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-foreground">
              Review Advance Request
            </h2>
            <p className="text-xs text-muted-foreground">
              {advance.employee?.full_name} ({advance.employee?.employee_code})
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

        <form onSubmit={handleApprove} className="space-y-4 p-6">
          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>{error}</span>
            </div>
          )}

          <div className="rounded-xl border border-border bg-surface-elevated/60 p-3.5 text-xs space-y-1">
            <p className="text-muted-foreground">
              Requested:{" "}
              <span className="font-bold text-foreground">
                {formatINR(advance.requested_amount)}
              </span>{" "}
              on {advance.advance_date}
            </p>
            <p className="text-muted-foreground">
              Reason: <span className="text-foreground">{advance.reason}</span>
            </p>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">
              Approved Amount (₹) *
            </label>
            <input
              type="number"
              min="1"
              step="0.01"
              required
              value={approvedAmount}
              onChange={(e) => setApprovedAmount(e.target.value)}
              className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground focus:border-brand focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">
              Admin Remarks (Optional)
            </label>
            <input
              type="text"
              value={adminRemarks}
              onChange={(e) => setAdminRemarks(e.target.value)}
              placeholder="Approval / rejection note"
              className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground focus:border-brand focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
            {confirmReject ? (
              <div className="flex items-center gap-2">
                <span className="text-xs text-rose-300">Confirm reject?</span>
                <Button
                  type="button"
                  variant="danger"
                  size="sm"
                  disabled={submitting}
                  onClick={() => void handleReject()}
                >
                  Yes, Reject
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={submitting}
                  onClick={() => setConfirmReject(false)}
                >
                  Back
                </Button>
              </div>
            ) : (
              <Button
                type="button"
                variant="danger"
                size="sm"
                disabled={submitting}
                onClick={() => setConfirmReject(true)}
              >
                Reject
              </Button>
            )}

            <Button type="submit" size="sm" disabled={submitting}>
              <Check className="h-3.5 w-3.5" />
              {submitting ? "Saving..." : "Approve"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface RecoveryModalProps {
  advance: DbAdvancePayment | null;
  defaultDate: string;
  onClose: () => void;
  onSubmit: (
    advance: DbAdvancePayment,
    recoveredAmount: number,
    recoveryDate: string,
    notes: string
  ) => Promise<void>;
}

export function RecoveryModal({
  advance,
  defaultDate,
  onClose,
  onSubmit,
}: RecoveryModalProps) {
  const totalBase = advance
    ? Number(advance.approved_amount ?? advance.requested_amount)
    : 0;
  const remaining = advance
    ? Math.max(0, totalBase - Number(advance.recovered_amount))
    : 0;

  const [amount, setAmount] = useState(remaining > 0 ? String(remaining) : "");
  const [recoveryDate, setRecoveryDate] = useState(defaultDate);
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!advance) return null;

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    const parsed = Number(amount);
    if (amount.trim() === "" || Number.isNaN(parsed) || parsed <= 0) {
      setError("Recovery amount must be greater than zero.");
      return;
    }
    if (parsed > remaining) {
      setError(
        `Recovery (${formatINR(parsed)}) cannot exceed remaining balance (${formatINR(remaining)}).`
      );
      return;
    }
    if (!recoveryDate) {
      setError("Recovery date is required.");
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit(advance, parsed, recoveryDate, notes.trim());
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to record recovery."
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
              Advance Recovery &amp; History
            </h2>
            <p className="text-xs text-muted-foreground">
              {advance.employee?.full_name} ({advance.employee?.employee_code})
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
              <p className="text-muted-foreground">Approved</p>
              <p className="mt-0.5 text-sm font-bold text-foreground">
                {formatINR(totalBase)}
              </p>
            </div>
            <div>
              <p className="text-muted-foreground">Recovered</p>
              <p className="mt-0.5 text-sm font-bold text-emerald-300">
                {formatINR(advance.recovered_amount)}
              </p>
            </div>
            <div>
              <p className="text-muted-foreground">Remaining</p>
              <p className="mt-0.5 text-sm font-bold text-amber-300">
                {formatINR(remaining)}
              </p>
            </div>
          </div>

          {remaining > 0 && (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                  <span>{error}</span>
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted-foreground">
                    Recovery Amount (₹) *
                  </label>
                  <input
                    type="number"
                    min="1"
                    max={remaining}
                    step="0.01"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground focus:border-brand focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted-foreground">
                    Recovery Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={recoveryDate}
                    onChange={(e) => setRecoveryDate(e.target.value)}
                    className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground focus:border-brand focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">
                  Notes (Optional)
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Deducted from monthly salary / Cash returned"
                  className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground focus:border-brand focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2">
                <Button type="submit" size="sm" disabled={submitting}>
                  {submitting ? "Recording..." : "Record Recovery"}
                </Button>
              </div>
            </form>
          )}

          <div className="space-y-2 border-t border-border pt-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Recovery History ({advance.advance_recoveries.length})
            </p>
            {advance.advance_recoveries.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                No recovery entries recorded yet.
              </p>
            ) : (
              <div className="space-y-2">
                {advance.advance_recoveries.map((rec) => (
                  <div
                    key={rec.id}
                    className="flex items-center justify-between rounded-lg border border-border bg-surface-elevated/60 px-3 py-2 text-xs"
                  >
                    <div>
                      <p className="font-mono text-foreground">
                        {rec.recovery_date}
                      </p>
                      {rec.notes && (
                        <p className="text-muted-foreground">{rec.notes}</p>
                      )}
                    </div>
                    <Badge variant="success">
                      {formatINR(rec.recovered_amount)}
                    </Badge>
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
