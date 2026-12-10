"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle, CheckCircle2, Plus, Wallet } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { submitEmployeeAdvanceRequest } from "@/lib/supabase/finance";
import { useEmployeePortal } from "@/components/layout/EmployeeShell";
import { PageHeader } from "@/components/ui/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { StatCard } from "@/components/ui/StatCard";
import { formatINR } from "@/data/mockData";
import type { DbAdvancePayment } from "@/types/finance";

function EmployeeAdvancesContent() {
  const { context } = useEmployeePortal();
  const employee = context?.employee;

  const today = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const [advances, setAdvances] = useState<DbAdvancePayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [amount, setAmount] = useState("");
  const [advanceDate, setAdvanceDate] = useState(today);
  const [reason, setReason] = useState("");

  const loadAdvances = useCallback(async () => {
    if (!employee) return;
    const supabase = createClient();
    const { data, error: fetchError } = await supabase
      .from("advance_payments")
      .select("*, advance_recoveries(*)")
      .eq("employee_id", employee.id)
      .order("advance_date", { ascending: false });

    if (fetchError) {
      setError(fetchError.message);
    } else {
      setAdvances((data ?? []) as DbAdvancePayment[]);
    }
    setLoading(false);
  }, [employee]);

  useEffect(() => {
    if (!employee) return;
    let cancelled = false;
    const supabase = createClient();

    supabase
      .from("advance_payments")
      .select("*, advance_recoveries(*)")
      .eq("employee_id", employee.id)
      .order("advance_date", { ascending: false })
      .then(({ data, error: fetchError }) => {
        if (cancelled) return;
        if (fetchError) {
          setError(fetchError.message);
        } else {
          setAdvances((data ?? []) as DbAdvancePayment[]);
        }
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [employee]);

  const handleRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!employee) return;

    setError(null);
    setSuccess(null);

    const parsedAmount = Number(amount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError("Please enter a valid positive advance amount.");
      return;
    }
    if (!reason.trim()) {
      setError("Please provide a reason for the advance request.");
      return;
    }

    setSubmitting(true);
    try {
      await submitEmployeeAdvanceRequest({
        employeeId: employee.id,
        requestedAmount: parsedAmount,
        advanceDate,
        reason,
      });
      setSuccess("Advance request submitted for Admin approval.");
      setAmount("");
      setReason("");
      await loadAdvances();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to submit advance request."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const totalApproved = advances.reduce((sum, a) => {
    if (
      a.status === "Approved" ||
      a.status === "Partially Recovered" ||
      a.status === "Settled"
    ) {
      return sum + (a.approved_amount ?? a.requested_amount);
    }
    return sum;
  }, 0);
  const totalRecovered = advances.reduce(
    (sum, a) => sum + a.recovered_amount,
    0
  );
  const outstandingBalance = Math.max(0, totalApproved - totalRecovered);

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Advances"
        description="Request salary advances and track your approval status, outstanding balance, and recovery history."
      />

      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-sm text-rose-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-sm text-emerald-800">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
          <span>{success}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          label="Outstanding Balance"
          value={formatINR(outstandingBalance)}
          icon={Wallet}
          tone="amber"
        />
        <StatCard
          label="Total Approved"
          value={formatINR(totalApproved)}
          icon={Wallet}
          tone="purple"
        />
        <StatCard
          label="Total Recovered"
          value={formatINR(totalRecovered)}
          icon={Wallet}
          tone="emerald"
        />
      </div>

      {/* Request Advance Form */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Plus className="h-4 w-4 text-brand-light" />
            Request New Advance
          </CardTitle>
          <CardDescription>
            Submit an advance request. Admin will review and set the approved
            amount.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={handleRequestSubmit}
            className="grid grid-cols-1 gap-4 sm:grid-cols-3"
          >
            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                Requested Amount (₹)
              </label>
              <input
                type="number"
                min={1}
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="e.g. 2000"
                className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                Date Needed
              </label>
              <input
                type="date"
                required
                value={advanceDate}
                onChange={(e) => setAdvanceDate(e.target.value)}
                className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground"
              />
            </div>

            <div className="flex items-end">
              <Button
                type="submit"
                disabled={submitting}
                className="h-10 w-full"
              >
                {submitting ? "Submitting..." : "Submit Request"}
              </Button>
            </div>

            <div className="sm:col-span-3">
              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                Reason
              </label>
              <input
                type="text"
                required
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Reason for advance request"
                className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground"
              />
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Advance History */}
      <Card>
        <CardHeader>
          <CardTitle>Advance &amp; Recovery History</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {loading ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Loading advance history...
            </p>
          ) : advances.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No advance requests or entries found.
            </p>
          ) : (
            advances.map((adv) => {
              const approved = adv.approved_amount ?? adv.requested_amount;
              const remaining =
                adv.status === "Rejected" || adv.status === "Pending"
                  ? 0
                  : Math.max(0, approved - adv.recovered_amount);

              return (
                <div
                  key={adv.id}
                  className="rounded-xl border border-border bg-surface-elevated p-4 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-foreground">
                        {adv.reason}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {adv.advance_date} &bull; {adv.entry_source}
                      </p>
                    </div>
                    <Badge
                      variant={
                        adv.status === "Settled" || adv.status === "Approved"
                          ? "success"
                          : adv.status === "Partially Recovered"
                          ? "info"
                          : adv.status === "Rejected"
                          ? "danger"
                          : "warning"
                      }
                    >
                      {adv.status}
                    </Badge>
                  </div>

                  <div className="flex flex-wrap gap-4 text-xs">
                    <span className="text-muted-foreground">
                      Requested:{" "}
                      <strong className="text-foreground">
                        {formatINR(adv.requested_amount)}
                      </strong>
                    </span>
                    {adv.approved_amount !== null && (
                      <span className="text-muted-foreground">
                        Approved:{" "}
                        <strong className="text-foreground">
                          {formatINR(adv.approved_amount)}
                        </strong>
                      </span>
                    )}
                    <span className="text-muted-foreground">
                      Recovered:{" "}
                      <strong className="text-emerald-400">
                        {formatINR(adv.recovered_amount)}
                      </strong>
                    </span>
                    <span className="text-muted-foreground">
                      Remaining:{" "}
                      <strong className="text-amber-700">
                        {formatINR(remaining)}
                      </strong>
                    </span>
                  </div>

                  {adv.advance_recoveries &&
                    adv.advance_recoveries.length > 0 && (
                      <div className="border-t border-border/70 pt-2">
                        <p className="mb-1 text-[11px] font-semibold text-muted-foreground">
                          Recovery History
                        </p>
                        <div className="space-y-1">
                          {adv.advance_recoveries.map((rec) => (
                            <div
                              key={rec.id}
                              className="flex items-center justify-between text-xs"
                            >
                              <span className="text-muted-foreground">
                                {rec.recovery_date}{" "}
                                {rec.notes ? `— ${rec.notes}` : ""}
                              </span>
                              <span className="font-medium text-emerald-400">
                                {formatINR(rec.recovered_amount)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                </div>
              );
            })
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function EmployeeAdvancesPage() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-sm text-muted-foreground">
          Loading advances...
        </div>
      }
    >
      <EmployeeAdvancesContent />
    </Suspense>
  );
}
