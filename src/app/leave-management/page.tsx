"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CalendarCheck,
  Check,
  CheckCircle2,
  Clock,
  PhoneCall,
  RefreshCw,
  X,
} from "lucide-react";
import {
  Badge,
  Button,
  DataTable,
  PageHeader,
  SearchFilterBar,
  StatCard,
  type Column,
} from "@/components/ui";
import { createClient } from "@/lib/supabase/client";
import { createNotifications } from "@/lib/supabase/notifications";
import type {
  DbLeaveRequest,
  DbMonthlyLeaveBalance,
  SimpleEmployeeOption,
} from "@/types/operations";

function LeaveManagementContent() {
  const todayStr = new Date().toISOString().slice(0, 10);
  const currentMonthStr = todayStr.slice(0, 7);

  const [requests, setRequests] = useState<DbLeaveRequest[]>([]);
  const [balances, setBalances] = useState<DbMonthlyLeaveBalance[]>([]);
  const [employees, setEmployees] = useState<SimpleEmployeeOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<"requests" | "balances">(
    "requests"
  );
  const [selectedMonth, setSelectedMonth] = useState(currentMonthStr);
  const [selectedDate, setSelectedDate] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [reviewing, setReviewing] = useState<DbLeaveRequest | null>(null);
  const [isPaidLeave, setIsPaidLeave] = useState(true);
  const [notifiedOwner, setNotifiedOwner] = useState(false);
  const [eventConflict, setEventConflict] = useState(false);
  const [peakSeason, setPeakSeason] = useState(false);
  const [adminRemarks, setAdminRemarks] = useState("");
  const [confirmReject, setConfirmReject] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    const supabase = createClient();
    const [reqRes, balRes, empRes] = await Promise.all([
      supabase
        .from("leave_requests")
        .select(
          "*, employee:employees(id, profile_id, employee_code, full_name)"
        )
        .order("created_at", { ascending: false }),
      supabase
        .from("monthly_leave_balances")
        .select("*, employee:employees(id, employee_code, full_name)")
        .order("leave_month", { ascending: false }),
      supabase
        .from("employees")
        .select("id, profile_id, employee_code, full_name, status")
        .order("full_name", { ascending: true }),
    ]);

    if (reqRes.error) throw new Error(reqRes.error.message);
    if (balRes.error) throw new Error(balRes.error.message);
    if (empRes.error) throw new Error(empRes.error.message);

    return {
      requests: (reqRes.data ?? []) as DbLeaveRequest[],
      balances: (balRes.data ?? []) as DbMonthlyLeaveBalance[],
      employees: (empRes.data ?? []) as SimpleEmployeeOption[],
    };
  }, []);

  const refreshData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await loadData();
      setRequests(res.requests);
      setBalances(res.balances);
      setEmployees(res.employees);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load leave records."
      );
    } finally {
      setLoading(false);
    }
  }, [loadData]);

  useEffect(() => {
    let cancelled = false;
    loadData()
      .then((res) => {
        if (!cancelled) {
          setRequests(res.requests);
          setBalances(res.balances);
          setEmployees(res.employees);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load leave records."
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [loadData]);

  const showSuccess = (msg: string) => {
    setSuccessMessage(msg);
    setTimeout(() => {
      setSuccessMessage((curr) => (curr === msg ? null : curr));
    }, 4000);
  };

  const openReview = (req: DbLeaveRequest) => {
    setReviewing(req);
    setIsPaidLeave(req.leave_type === "Paid" || req.is_paid_leave);
    setNotifiedOwner(req.notified_owner_by_phone);
    setEventConflict(req.is_event_day_conflict);
    setPeakSeason(req.is_peak_season);
    setAdminRemarks(req.admin_remarks ?? "");
    setConfirmReject(false);
  };

  const handleDecision = async (decision: "Approved" | "Rejected") => {
    if (!reviewing) return;
    setSubmitting(true);
    setError(null);

    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Admin session expired.");

      const leaveMonth = `${reviewing.from_date.slice(0, 7)}-01`;

      if (decision === "Approved" && isPaidLeave) {
        const existingBal = balances.find(
          (b) =>
            b.employee_id === reviewing.employee_id &&
            b.leave_month === leaveMonth
        );
        const usedSoFar = Number(existingBal?.used_paid_leaves ?? 0);
        const nextUsed = usedSoFar + Number(reviewing.days_count);

        if (nextUsed > 3) {
          throw new Error(
            `Paid leave limit exceeded: ${usedSoFar}/3 used this month. Approve as unpaid leave instead.`
          );
        }

        const { error: balErr } = await supabase
          .from("monthly_leave_balances")
          .upsert(
            {
              employee_id: reviewing.employee_id,
              leave_month: leaveMonth,
              allocated_paid_leaves: 3,
              used_paid_leaves: nextUsed,
              expired_leaves: existingBal?.expired_leaves ?? 0,
            },
            { onConflict: "employee_id,leave_month" }
          );

        if (balErr) throw new Error(balErr.message);
      }

      const { error: updErr } = await supabase
        .from("leave_requests")
        .update({
          status: decision,
          is_paid_leave: decision === "Approved" ? isPaidLeave : false,
          notified_owner_by_phone: notifiedOwner,
          is_event_day_conflict: eventConflict,
          is_peak_season: peakSeason,
          admin_remarks: adminRemarks.trim() || null,
          reviewed_by: user.id,
          reviewed_at: new Date().toISOString(),
        })
        .eq("id", reviewing.id);

      if (updErr) throw new Error(updErr.message);

      await createNotifications({
        recipientProfileIds: [reviewing.employee?.profile_id],
        title: `Leave Request ${decision}`,
        message: `Your ${reviewing.leave_type} leave (${reviewing.from_date} to ${reviewing.to_date}) was ${decision.toLowerCase()}.`,
        type: "leave_decision",
        entityType: "leave_request",
        entityId: reviewing.id,
      });

      setReviewing(null);
      await refreshData();
      showSuccess(
        `Leave request ${decision.toLowerCase()} for ${reviewing.employee?.full_name ?? "employee"}.`
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update leave request."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const filteredRequests = useMemo(() => {
    const q = search.trim().toLowerCase();
    return requests.filter((r) => {
      const matchesMonth =
        !selectedMonth || r.from_date.startsWith(selectedMonth);
      const matchesDate =
        !selectedDate ||
        (r.from_date <= selectedDate && r.to_date >= selectedDate);
      const matchesStatus =
        statusFilter === "ALL" || r.status === statusFilter;
      const matchesSearch =
        !q ||
        (r.employee?.full_name ?? "").toLowerCase().includes(q) ||
        (r.employee?.employee_code ?? "").toLowerCase().includes(q) ||
        r.reason.toLowerCase().includes(q);
      return matchesMonth && matchesDate && matchesStatus && matchesSearch;
    });
  }, [requests, selectedMonth, selectedDate, statusFilter, search]);

  const monthBalances = useMemo(() => {
    const monthKey = `${selectedMonth || currentMonthStr}-01`;
    const q = search.trim().toLowerCase();

    return employees
      .map((emp) => {
        const bal = balances.find(
          (b) => b.employee_id === emp.id && b.leave_month === monthKey
        );
        const allocated = bal?.allocated_paid_leaves ?? 3;
        const used = Number(bal?.used_paid_leaves ?? 0);
        return {
          employeeId: emp.id,
          employeeCode: emp.employee_code,
          employeeName: emp.full_name,
          allocated,
          used,
          remaining: Math.max(0, allocated - used),
          expired: Number(bal?.expired_leaves ?? 0),
        };
      })
      .filter(
        (b) =>
          !q ||
          b.employeeName.toLowerCase().includes(q) ||
          b.employeeCode.toLowerCase().includes(q)
      );
  }, [employees, balances, selectedMonth, currentMonthStr, search]);

  const pendingCount = requests.filter((r) => r.status === "Pending").length;
  const approvedPaidCount = filteredRequests
    .filter((r) => r.status === "Approved" && r.is_paid_leave)
    .reduce((s, r) => s + Number(r.days_count), 0);

  const requestColumns: Column<DbLeaveRequest>[] = [
    {
      key: "employee",
      header: "Staff Member",
      render: (r) => (
        <div>
          <p className="font-semibold text-foreground">
            {r.employee?.full_name ?? "Unknown"}
          </p>
          <p className="font-mono text-xs text-muted-foreground">
            {r.employee?.employee_code ?? "—"}
          </p>
        </div>
      ),
    },
    {
      key: "type",
      header: "Type & Paid",
      render: (r) => (
        <div className="flex flex-wrap gap-1">
          <Badge variant="purple">{r.leave_type}</Badge>
          {r.status === "Approved" && (
            <Badge variant={r.is_paid_leave ? "success" : "default"}>
              {r.is_paid_leave ? "Paid" : "Unpaid"}
            </Badge>
          )}
        </div>
      ),
    },
    {
      key: "dates",
      header: "Dates",
      render: (r) => (
        <div className="text-xs">
          <p className="font-mono text-foreground">
            {r.from_date} → {r.to_date}
          </p>
          <p className="text-muted-foreground">{r.days_count} day(s)</p>
        </div>
      ),
    },
    {
      key: "reason",
      header: "Reason & Flags",
      render: (r) => (
        <div className="max-w-[220px] space-y-1 text-xs">
          <p className="truncate text-foreground">{r.reason}</p>
          <div className="flex flex-wrap gap-1">
            {r.notified_owner_by_phone && (
              <Badge variant="info">
                <PhoneCall className="h-3 w-3" />
                Phone Verified
              </Badge>
            )}
            {r.is_event_day_conflict && (
              <Badge variant="danger">Event Conflict</Badge>
            )}
          </div>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      align: "center",
      render: (r) => (
        <Badge
          variant={
            r.status === "Approved"
              ? "success"
              : r.status === "Rejected"
                ? "danger"
                : "warning"
          }
        >
          {r.status}
        </Badge>
      ),
    },
    {
      key: "action",
      header: "Decision",
      align: "right",
      render: (r) =>
        r.status === "Pending" ? (
          <Button size="sm" onClick={() => openReview(r)}>
            Review
          </Button>
        ) : (
          <span className="text-xs text-muted-foreground">Reviewed</span>
        ),
    },
  ];

  const balanceColumns: Column<(typeof monthBalances)[number]>[] = [
    {
      key: "employee",
      header: "Staff Member",
      render: (b) => (
        <div>
          <p className="font-semibold text-foreground">{b.employeeName}</p>
          <p className="font-mono text-xs text-muted-foreground">
            {b.employeeCode}
          </p>
        </div>
      ),
    },
    {
      key: "allocated",
      header: "Monthly Quota",
      align: "center",
      render: (b) => <Badge variant="purple">{b.allocated} Paid</Badge>,
    },
    {
      key: "used",
      header: "Used",
      align: "center",
      render: (b) => <span className="font-mono text-xs">{b.used}</span>,
    },
    {
      key: "remaining",
      header: "Remaining",
      align: "center",
      render: (b) => (
        <Badge variant={b.remaining > 0 ? "success" : "warning"}>
          {b.remaining}
        </Badge>
      ),
    },
    {
      key: "expired",
      header: "Expired (No Carry-Fwd)",
      align: "right",
      render: (b) => (
        <span className="font-mono text-xs text-muted-foreground">
          {b.expired}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Leave Management"
        description="Manage employee leave requests, 3/month paid leave quota (no carry-forward), and owner phone verification."
        actions={
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void refreshData()}
            disabled={loading}
          >
            <RefreshCw
              className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
            />
            Refresh
          </Button>
        }
      />

      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-sm text-rose-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      {successMessage && (
        <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-sm text-emerald-200">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
          <span>{successMessage}</span>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Pending Requests"
          value={pendingCount}
          subtitle="Awaiting Admin decision"
          icon={Clock}
          tone="amber"
        />
        <StatCard
          label="Paid Leave Limit"
          value="3 / mo"
          subtitle="Unused leaves expire month-end"
          icon={CalendarCheck}
          tone="purple"
        />
        <StatCard
          label="Approved Paid Days"
          value={approvedPaidCount}
          subtitle={selectedMonth || "All months"}
          icon={Check}
          tone="emerald"
        />
      </div>

      <div className="flex flex-col gap-3 rounded-xl border border-border bg-surface/95 p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant={activeTab === "requests" ? "primary" : "secondary"}
            size="sm"
            onClick={() => setActiveTab("requests")}
          >
            Leave Requests ({filteredRequests.length})
          </Button>
          <Button
            variant={activeTab === "balances" ? "primary" : "secondary"}
            size="sm"
            onClick={() => setActiveTab("balances")}
          >
            Monthly Paid Balances ({selectedMonth || currentMonthStr})
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="h-9 rounded-lg border border-border bg-surface-elevated px-2.5 text-xs text-foreground focus:border-brand focus:outline-none"
          />
          {activeTab === "requests" && (
            <>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="h-9 rounded-lg border border-border bg-surface-elevated px-2.5 text-xs text-foreground focus:border-brand focus:outline-none"
              />
              {selectedDate && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelectedDate("")}
                >
                  Clear Date
                </Button>
              )}
            </>
          )}
        </div>
      </div>

      <SearchFilterBar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search employee or leave reason..."
        filterValue={activeTab === "requests" ? statusFilter : undefined}
        onFilterChange={
          activeTab === "requests" ? setStatusFilter : undefined
        }
        filterOptions={
          activeTab === "requests"
            ? [
                { label: "All", value: "ALL" },
                { label: "Pending", value: "Pending" },
                { label: "Approved", value: "Approved" },
                { label: "Rejected", value: "Rejected" },
              ]
            : undefined
        }
      />

      {loading ? (
        <div className="flex items-center justify-center rounded-xl border border-border bg-surface/95 py-16 text-sm text-muted-foreground">
          Loading leave records from Supabase...
        </div>
      ) : activeTab === "requests" ? (
        <DataTable
          columns={requestColumns}
          data={filteredRequests}
          keyExtractor={(r) => r.id}
          emptyMessage="No leave requests match your filters."
        />
      ) : (
        <DataTable
          columns={balanceColumns}
          data={monthBalances}
          keyExtractor={(b) => b.employeeId}
          emptyMessage="No employee balances found."
        />
      )}

      {reviewing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-border bg-surface shadow-2xl">
            <div className="flex items-center justify-between border-b border-border px-6 py-4">
              <div>
                <h2 className="text-lg font-semibold text-foreground">
                  Review Leave Request
                </h2>
                <p className="text-xs text-muted-foreground">
                  {reviewing.employee?.full_name} ({reviewing.from_date} →{" "}
                  {reviewing.to_date})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReviewing(null)}
                disabled={submitting}
                className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4 p-6 text-xs">
              <div className="rounded-xl border border-border bg-surface-elevated/60 p-3.5 space-y-1">
                <p className="text-muted-foreground">
                  Type:{" "}
                  <strong className="text-foreground">
                    {reviewing.leave_type}
                  </strong>{" "}
                  ({reviewing.days_count} day(s))
                </p>
                <p className="text-muted-foreground">
                  Reason:{" "}
                  <span className="text-foreground">{reviewing.reason}</span>
                </p>
              </div>

              <label className="flex items-center gap-2.5 text-foreground cursor-pointer">
                <input
                  type="checkbox"
                  checked={isPaidLeave}
                  onChange={(e) => setIsPaidLeave(e.target.checked)}
                  className="h-4 w-4 rounded border-border accent-violet-500"
                />
                Count as Paid Leave (max 3/month)
              </label>

              <label className="flex items-center gap-2.5 text-foreground cursor-pointer">
                <input
                  type="checkbox"
                  checked={notifiedOwner}
                  onChange={(e) => setNotifiedOwner(e.target.checked)}
                  className="h-4 w-4 rounded border-border accent-violet-500"
                />
                Owner verified direct phone notice
              </label>

              <label className="flex items-center gap-2.5 text-foreground cursor-pointer">
                <input
                  type="checkbox"
                  checked={eventConflict}
                  onChange={(e) => setEventConflict(e.target.checked)}
                  className="h-4 w-4 rounded border-border accent-violet-500"
                />
                Event-day conflict during season
              </label>

              <label className="flex items-center gap-2.5 text-foreground cursor-pointer">
                <input
                  type="checkbox"
                  checked={peakSeason}
                  onChange={(e) => setPeakSeason(e.target.checked)}
                  className="h-4 w-4 rounded border-border accent-violet-500"
                />
                Peak season leave (2-day deduction warning if unannounced)
              </label>

              <div className="space-y-1.5">
                <label className="font-medium text-muted-foreground">
                  Admin Remarks
                </label>
                <input
                  type="text"
                  value={adminRemarks}
                  onChange={(e) => setAdminRemarks(e.target.value)}
                  placeholder="Optional approval or rejection note"
                  className="h-9.5 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground focus:border-brand focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
                {confirmReject ? (
                  <div className="flex items-center gap-2">
                    <span className="text-rose-300">Confirm reject?</span>
                    <Button
                      variant="danger"
                      size="sm"
                      disabled={submitting}
                      onClick={() => void handleDecision("Rejected")}
                    >
                      Yes, Reject
                    </Button>
                    <Button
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
                    variant="danger"
                    size="sm"
                    disabled={submitting}
                    onClick={() => setConfirmReject(true)}
                  >
                    Reject
                  </Button>
                )}

                <Button
                  size="sm"
                  disabled={submitting}
                  onClick={() => void handleDecision("Approved")}
                >
                  <Check className="h-3.5 w-3.5" />
                  {submitting ? "Saving..." : "Approve Leave"}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function LeaveManagementPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center rounded-xl border border-border bg-surface/95 py-16 text-sm text-muted-foreground">
          Loading leave management...
        </div>
      }
    >
      <LeaveManagementContent />
    </Suspense>
  );
}
