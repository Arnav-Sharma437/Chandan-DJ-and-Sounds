"use client";

import React, { useEffect, useState } from "react";
import { IndianRupee, Shield } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useEmployeePortal } from "@/components/layout/EmployeeShell";
import { PageHeader } from "@/components/ui/PageHeader";
import { Badge } from "@/components/ui/Badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { StatCard } from "@/components/ui/StatCard";
import { formatINR } from "@/data/mockData";
import type { DbAdvancePayment, DbSalaryPayment } from "@/types/finance";

export default function EmployeeSalaryPage() {
  const { context } = useEmployeePortal();
  const employee = context?.employee;

  const [salaries, setSalaries] = useState<DbSalaryPayment[]>([]);
  const [remainingAdvance, setRemainingAdvance] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!employee) return;
    let cancelled = false;
    const supabase = createClient();

    Promise.all([
      supabase
        .from("salary_payments")
        .select("*, salary_transactions(*)")
        .eq("employee_id", employee.id)
        .order("salary_month", { ascending: false }),
      supabase
        .from("advance_payments")
        .select("approved_amount, requested_amount, recovered_amount, status")
        .eq("employee_id", employee.id)
        .in("status", ["Approved", "Partially Recovered"]),
    ]).then(([salRes, advRes]) => {
      if (cancelled) return;
      if (salRes.error) {
        setError(salRes.error.message);
      } else {
        setSalaries((salRes.data ?? []) as DbSalaryPayment[]);
      }
      const advRows = (advRes.data ?? []) as Pick<
        DbAdvancePayment,
        "approved_amount" | "requested_amount" | "recovered_amount" | "status"
      >[];
      const rem = advRows.reduce((sum, a) => {
        const approved = Number(a.approved_amount ?? a.requested_amount);
        const rec = Number(a.recovered_amount ?? 0);
        return sum + Math.max(0, approved - rec);
      }, 0);
      setRemainingAdvance(rem);
      setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [employee]);

  const totalEarned = salaries.reduce((sum, s) => sum + s.final_salary, 0);
  const totalPaid = salaries.reduce((sum, s) => sum + s.paid_amount, 0);
  const totalPending = salaries.reduce((sum, s) => sum + s.pending_amount, 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Salary & Payments"
        description="Read-only breakdown of your monthly salary, deductions, and Cash/UPI payment history."
        actions={
          <Badge variant="default">
            <Shield className="h-3 w-3" />
            Read-Only
          </Badge>
        }
      />

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-sm text-rose-800">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Final Salary"
          value={formatINR(totalEarned)}
          icon={IndianRupee}
          tone="purple"
        />
        <StatCard
          label="Total Paid"
          value={formatINR(totalPaid)}
          icon={IndianRupee}
          tone="emerald"
        />
        <StatCard
          label="Pending Salary"
          value={formatINR(totalPending)}
          icon={IndianRupee}
          tone="amber"
        />
        <StatCard
          label="Remaining Advance"
          value={formatINR(remainingAdvance)}
          subtitle="Balance left to recover"
          icon={IndianRupee}
          tone="rose"
        />
      </div>

      {loading ? (
        <p className="py-10 text-center text-sm text-muted-foreground">
          Loading salary records...
        </p>
      ) : salaries.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            No monthly salary records generated yet.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {salaries.map((sal) => (
            <Card key={sal.id}>
              <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle className="text-base">
                    Month: {sal.salary_month.slice(0, 7)}
                  </CardTitle>
                  <CardDescription>
                    {sal.employee_type_snapshot} &bull; Base Rate:{" "}
                    {formatINR(sal.base_rate_snapshot)} &bull; Working Days:{" "}
                    {sal.working_days}
                  </CardDescription>
                </div>
                <Badge
                  variant={
                    sal.status === "Paid"
                      ? "success"
                      : sal.status === "Partial"
                      ? "warning"
                      : "danger"
                  }
                >
                  {sal.status}
                </Badge>
              </CardHeader>

              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                  <div className="rounded-lg bg-surface-elevated p-3">
                    <p className="text-[11px] text-muted-foreground">
                      Night Duty
                    </p>
                    <p className="text-sm font-semibold text-foreground">
                      {formatINR(sal.night_duty_payment)}
                    </p>
                  </div>
                  <div className="rounded-lg bg-surface-elevated p-3">
                    <p className="text-[11px] text-muted-foreground">
                      Petrol Allowance
                    </p>
                    <p className="text-sm font-semibold text-emerald-400">
                      +{formatINR(sal.petrol_allowance)}
                    </p>
                  </div>
                  <div className="rounded-lg bg-surface-elevated p-3">
                    <p className="text-[11px] text-muted-foreground">
                      Advance Deduction
                    </p>
                    <p className="text-sm font-semibold text-rose-400">
                      -{formatINR(sal.advance_deduction)}
                    </p>
                  </div>
                  <div className="rounded-lg bg-surface-elevated p-3">
                    <p className="text-[11px] text-muted-foreground">
                      Fine Deduction
                    </p>
                    <p className="text-sm font-semibold text-rose-400">
                      -{formatINR(sal.fine_deduction)}
                    </p>
                  </div>
                  <div className="rounded-lg bg-surface-elevated p-3">
                    <p className="text-[11px] text-muted-foreground">
                      Final Salary
                    </p>
                    <p className="text-sm font-bold text-foreground">
                      {formatINR(sal.final_salary)}
                    </p>
                  </div>
                  <div className="rounded-lg bg-surface-elevated p-3">
                    <p className="text-[11px] text-muted-foreground">
                      Paid / Pending
                    </p>
                    <p className="text-sm font-semibold text-foreground">
                      {formatINR(sal.paid_amount)} /{" "}
                      <span className="text-amber-700">
                        {formatINR(sal.pending_amount)}
                      </span>
                    </p>
                  </div>
                </div>

                {sal.salary_transactions &&
                  sal.salary_transactions.length > 0 && (
                    <div className="rounded-xl border border-border bg-surface-elevated/60 p-3">
                      <p className="mb-2 text-xs font-semibold text-muted-foreground">
                        Payment Transactions
                      </p>
                      <div className="space-y-1.5">
                        {sal.salary_transactions.map((tx) => (
                          <div
                            key={tx.id}
                            className="flex flex-wrap items-center justify-between gap-2 text-xs"
                          >
                            <span className="text-foreground">
                              {tx.payment_date} &bull;{" "}
                              <Badge variant="info">{tx.payment_mode}</Badge>
                              {tx.reference_note && (
                                <span className="ml-2 text-muted-foreground">
                                  ({tx.reference_note})
                                </span>
                              )}
                            </span>
                            <span className="font-semibold text-emerald-400">
                              {formatINR(tx.amount)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
