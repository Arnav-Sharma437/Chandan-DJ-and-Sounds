"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CalendarOff,
  CheckCircle2,
  PhoneCall,
  Plus,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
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
import { DataTable, type Column } from "@/components/ui/DataTable";
import { StatCard } from "@/components/ui/StatCard";
import type {
  DbLeaveRequest,
  DbLeaveType,
  DbMonthlyLeaveBalance,
} from "@/types/operations";

function EmployeeLeavesContent() {
  const { context } = useEmployeePortal();
  const employee = context?.employee;

  const today = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const monthStart = useMemo(() => `${today.slice(0, 7)}-01`, [today]);

  const [leaves, setLeaves] = useState<DbLeaveRequest[]>([]);
  const [balance, setBalance] = useState<DbMonthlyLeaveBalance | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [leaveType, setLeaveType] = useState<DbLeaveType>("Casual");
  const [fromDate, setFromDate] = useState(today);
  const [toDate, setToDate] = useState(today);
  const [reason, setReason] = useState("");

  const loadData = useCallback(async () => {
    if (!employee) return;
    const supabase = createClient();
    const [leaveRes, balRes] = await Promise.all([
      supabase
        .from("leave_requests")
        .select("*")
        .eq("employee_id", employee.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("monthly_leave_balances")
        .select("*")
        .eq("employee_id", employee.id)
        .eq("leave_month", monthStart)
        .maybeSingle(),
    ]);

    if (leaveRes.error) {
      setError(leaveRes.error.message);
    } else {
      setLeaves((leaveRes.data ?? []) as DbLeaveRequest[]);
    }
    setBalance((balRes.data ?? null) as DbMonthlyLeaveBalance | null);
    setLoading(false);
  }, [employee, monthStart]);

  useEffect(() => {
    if (!employee) return;
    let cancelled = false;
    const supabase = createClient();

    Promise.all([
      supabase
        .from("leave_requests")
        .select("*")
        .eq("employee_id", employee.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("monthly_leave_balances")
        .select("*")
        .eq("employee_id", employee.id)
        .eq("leave_month", monthStart)
        .maybeSingle(),
    ])
      .then(([leaveRes, balRes]) => {
        if (cancelled) return;
        if (leaveRes.error) {
          setError(leaveRes.error.message);
        } else {
          setLeaves((leaveRes.data ?? []) as DbLeaveRequest[]);
        }
        setBalance((balRes.data ?? null) as DbMonthlyLeaveBalance | null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [employee, monthStart]);

  const handleSubmitLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!employee) return;

    setError(null);
    setSuccess(null);

    if (toDate < fromDate) {
      setError("End date cannot be earlier than start date.");
      return;
    }
    if (!reason.trim()) {
      setError("Please enter a reason for leave.");
      return;
    }

    const startMs = new Date(`${fromDate}T00:00:00Z`).getTime();
    const endMs = new Date(`${toDate}T00:00:00Z`).getTime();
    const daysCount = Math.max(
      1,
      Math.round((endMs - startMs) / (1000 * 60 * 60 * 24)) + 1
    );

    setSubmitting(true);
    try {
      const supabase = createClient();
      // Strictly respect RLS: employee cannot self-declare paid leave or phone notice
      const { error: insertError } = await supabase
        .from("leave_requests")
        .insert({
          employee_id: employee.id,
          leave_type: leaveType,
          from_date: fromDate,
          to_date: toDate,
          days_count: daysCount,
          is_paid_leave: false,
          notified_owner_by_phone: false,
          is_event_day_conflict: false,
          is_peak_season: false,
          reason: reason.trim(),
          status: "Pending",
          reviewed_by: null,
          reviewed_at: null,
          admin_remarks: null,
        });

      if (insertError) {
        throw new Error(insertError.message);
      }

      setSuccess(
        "Leave request submitted. Please also inform the owner by phone."
      );
      setReason("");
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to submit leave request."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const allocated = balance?.allocated_paid_leaves ?? 3;
  const used = balance?.used_paid_leaves ?? 0;
  const remaining = Math.max(0, allocated - used);

  const columns: Column<DbLeaveRequest>[] = [
    {
      key: "dates",
      header: "Leave Dates",
      render: (l) => (
        <div>
          <p className="font-medium text-foreground">
            {l.from_date} to {l.to_date}
          </p>
          <p className="text-xs text-muted-foreground">
            {l.days_count} day(s) &bull; {l.leave_type}
          </p>
        </div>
      ),
    },
    {
      key: "reason",
      header: "Reason",
      render: (l) => (
        <span className="text-sm text-muted-foreground">{l.reason}</span>
      ),
    },
    {
      key: "paid",
      header: "Paid Leave",
      render: (l) => (
        <Badge variant={l.is_paid_leave ? "success" : "default"}>
          {l.is_paid_leave ? "Paid" : "Unpaid / Pending"}
        </Badge>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (l) => (
        <Badge
          variant={
            l.status === "Approved"
              ? "success"
              : l.status === "Rejected"
              ? "danger"
              : "warning"
          }
        >
          {l.status}
        </Badge>
      ),
    },
    {
      key: "remarks",
      header: "Admin Remarks",
      render: (l) => (
        <span className="text-xs text-muted-foreground">
          {l.admin_remarks || "—"}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Leaves"
        description="Apply for leave and track your monthly paid leave balance (3 paid leaves/month, no carry-forward)."
      />

      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-sm text-rose-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-sm text-emerald-200">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
          <span>{success}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          label="Allocated Paid Leaves"
          value={`${allocated}`}
          subtitle="Expires at month end"
          icon={CalendarOff}
          tone="purple"
        />
        <StatCard
          label="Used Paid Leaves"
          value={`${used}`}
          icon={CalendarOff}
          tone="amber"
        />
        <StatCard
          label="Remaining Paid Leaves"
          value={`${remaining}`}
          icon={CalendarOff}
          tone="emerald"
        />
      </div>

      <div className="flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-200">
        <PhoneCall className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
        <span>
          Policy Reminder: Maximum 3 paid leaves per month (no carry-forward).
          Event days during peak season are not eligible. You must inform the
          owner directly by phone; Admin verifies phone notice and approves
          paid/unpaid classification.
        </span>
      </div>

      {/* Apply Leave Form */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Plus className="h-4 w-4 text-brand-light" />
            Apply for Leave
          </CardTitle>
          <CardDescription>
            Submit your leave dates and reason for Admin review
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={handleSubmitLeave}
            className="grid grid-cols-1 gap-4 sm:grid-cols-4"
          >
            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                Leave Type
              </label>
              <select
                value={leaveType}
                onChange={(e) => setLeaveType(e.target.value as DbLeaveType)}
                className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground"
              >
                <option value="Casual">Casual</option>
                <option value="Sick">Sick</option>
                <option value="Emergency">Emergency</option>
                <option value="Paid">Paid</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                Start Date
              </label>
              <input
                type="date"
                required
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                End Date
              </label>
              <input
                type="date"
                required
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground"
              />
            </div>

            <div className="flex items-end">
              <Button
                type="submit"
                disabled={submitting}
                className="h-10 w-full"
              >
                {submitting ? "Submitting..." : "Submit Leave"}
              </Button>
            </div>

            <div className="sm:col-span-4">
              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                Reason
              </label>
              <input
                type="text"
                required
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Reason for leave"
                className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground"
              />
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Leave History</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Loading leave history...
            </p>
          ) : (
            <DataTable
              columns={columns}
              data={leaves}
              keyExtractor={(l) => l.id}
              emptyMessage="No leave requests submitted yet."
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function EmployeeLeavesPage() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-sm text-muted-foreground">
          Loading leaves...
        </div>
      }
    >
      <EmployeeLeavesContent />
    </Suspense>
  );
}
