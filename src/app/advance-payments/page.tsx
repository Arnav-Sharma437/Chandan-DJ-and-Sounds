"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  HandCoins,
  History,
  IndianRupee,
  Plus,
  RefreshCw,
  Users,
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
import {
  DirectAdvanceModal,
  RecoveryModal,
  ReviewAdvanceModal,
} from "@/components/advances/AdvanceModals";
import { createClient } from "@/lib/supabase/client";
import { createFinanceNotification } from "@/lib/supabase/finance";
import { formatINR } from "@/data/mockData";
import type { DbAdvancePayment, FinanceEmployeeOption } from "@/types/finance";

interface EmployeeAdvanceSummary {
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  totalApproved: number;
  totalRecovered: number;
  outstanding: number;
  pendingRequests: number;
}

function AdvancePaymentsContent() {
  const todayStr = new Date().toISOString().slice(0, 10);

  const [advances, setAdvances] = useState<DbAdvancePayment[]>([]);
  const [employees, setEmployees] = useState<FinanceEmployeeOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<"records" | "balances">("records");
  const [search, setSearch] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [directModalOpen, setDirectModalOpen] = useState(false);
  const [reviewingAdvance, setReviewingAdvance] =
    useState<DbAdvancePayment | null>(null);
  const [recoveryAdvance, setRecoveryAdvance] =
    useState<DbAdvancePayment | null>(null);

  const loadData = useCallback(async () => {
    const supabase = createClient();
    const [advRes, empRes] = await Promise.all([
      supabase
        .from("advance_payments")
        .select(
          "*, employee:employees(id, profile_id, employee_code, full_name), advance_recoveries(*)"
        )
        .order("advance_date", { ascending: false })
        .order("created_at", { ascending: false }),
      supabase
        .from("employees")
        .select(
          "id, profile_id, employee_code, full_name, employee_type, monthly_salary, daily_wage, status"
        )
        .order("full_name", { ascending: true }),
    ]);

    if (advRes.error) throw new Error(advRes.error.message);
    if (empRes.error) throw new Error(empRes.error.message);

    return {
      advances: (advRes.data ?? []) as DbAdvancePayment[],
      employees: (empRes.data ?? []) as FinanceEmployeeOption[],
    };
  }, []);

  const refreshData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await loadData();
      setAdvances(res.advances);
      setEmployees(res.employees);
      setRecoveryAdvance((curr) =>
        curr ? res.advances.find((a) => a.id === curr.id) ?? null : null
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load advance records."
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
          setAdvances(res.advances);
          setEmployees(res.employees);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Failed to load advance records."
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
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

  const handleDirectAdvanceSubmit = async (values: {
    employee_id: string;
    amount: number;
    advance_date: string;
    reason: string;
    admin_remarks: string;
  }) => {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) throw new Error("Admin session expired. Please sign in again.");

    const { data: inserted, error: insertError } = await supabase
      .from("advance_payments")
      .insert({
        employee_id: values.employee_id,
        entry_source: "Admin Direct",
        requested_amount: values.amount,
        approved_amount: values.amount,
        recovered_amount: 0,
        advance_date: values.advance_date,
        reason: values.reason,
        status: "Approved",
        reviewed_by: user.id,
        reviewed_at: new Date().toISOString(),
        admin_remarks: values.admin_remarks || null,
      })
      .select("id")
      .single();

    if (insertError || !inserted) {
      throw new Error(insertError?.message ?? "Failed to record advance.");
    }

    const emp = employees.find((e) => e.id === values.employee_id);
    await createFinanceNotification({
      recipientProfileId: emp?.profile_id,
      title: "Advance Recorded",
      message: `An advance of ${formatINR(values.amount)} (${values.advance_date}) has been approved and recorded.`,
      type: "advance_decision",
      entityType: "advance_payment",
      entityId: inserted.id,
    });

    setDirectModalOpen(false);
    await refreshData();
    showSuccess(`Recorded direct advance of ${formatINR(values.amount)}.`);
  };

  const handleReviewDecision = async (
    advance: DbAdvancePayment,
    decision: "Approved" | "Rejected",
    approvedAmount: number,
    adminRemarks: string
  ) => {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) throw new Error("Admin session expired. Please sign in again.");

    const { error: updateError } = await supabase
      .from("advance_payments")
      .update({
        status: decision,
        approved_amount: decision === "Approved" ? approvedAmount : 0,
        reviewed_by: user.id,
        reviewed_at: new Date().toISOString(),
        admin_remarks: adminRemarks || null,
      })
      .eq("id", advance.id);

    if (updateError) {
      throw new Error(updateError.message);
    }

    await createFinanceNotification({
      recipientProfileId: advance.employee?.profile_id,
      title: `Advance Request ${decision}`,
      message:
        decision === "Approved"
          ? `Your advance request (${advance.advance_date}) was approved for ${formatINR(approvedAmount)}.`
          : `Your advance request (${advance.advance_date}) for ${formatINR(advance.requested_amount)} was rejected.`,
      type: "advance_decision",
      entityType: "advance_payment",
      entityId: advance.id,
    });

    setReviewingAdvance(null);
    await refreshData();
    showSuccess(
      `${decision} advance request for ${advance.employee?.full_name ?? "employee"}.`
    );
  };

  const handleRecordRecovery = async (
    advance: DbAdvancePayment,
    recoveredAmount: number,
    recoveryDate: string,
    notes: string
  ) => {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) throw new Error("Admin session expired. Please sign in again.");

    const totalBase = Number(
      advance.approved_amount ?? advance.requested_amount
    );
    const nextRecovered = Number(advance.recovered_amount) + recoveredAmount;
    if (nextRecovered > totalBase) {
      throw new Error("Recovery amount exceeds remaining advance balance.");
    }

    const { error: recError } = await supabase
      .from("advance_recoveries")
      .insert({
        advance_id: advance.id,
        employee_id: advance.employee_id,
        salary_payment_id: null,
        recovered_amount: recoveredAmount,
        recovery_date: recoveryDate,
        notes: notes || null,
        recorded_by: user.id,
      });

    if (recError) {
      throw new Error(recError.message);
    }

    const nextStatus =
      nextRecovered >= totalBase ? "Settled" : "Partially Recovered";

    const { error: updError } = await supabase
      .from("advance_payments")
      .update({
        recovered_amount: nextRecovered,
        status: nextStatus,
      })
      .eq("id", advance.id);

    if (updError) {
      throw new Error(updError.message);
    }

    await refreshData();
    showSuccess(`Recorded recovery of ${formatINR(recoveredAmount)}.`);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return advances.filter((item) => {
      const matchesSearch =
        !q ||
        (item.employee?.full_name ?? "").toLowerCase().includes(q) ||
        (item.employee?.employee_code ?? "").toLowerCase().includes(q) ||
        item.reason.toLowerCase().includes(q);
      const matchesDate = !dateFilter || item.advance_date === dateFilter;
      const matchesStatus =
        statusFilter === "ALL" || item.status === statusFilter;
      return matchesSearch && matchesDate && matchesStatus;
    });
  }, [advances, search, dateFilter, statusFilter]);

  const employeeBalances = useMemo<EmployeeAdvanceSummary[]>(() => {
    const map = new Map<string, EmployeeAdvanceSummary>();
    for (const emp of employees) {
      map.set(emp.id, {
        employeeId: emp.id,
        employeeCode: emp.employee_code,
        employeeName: emp.full_name,
        totalApproved: 0,
        totalRecovered: 0,
        outstanding: 0,
        pendingRequests: 0,
      });
    }

    for (const adv of advances) {
      const entry = map.get(adv.employee_id) ?? {
        employeeId: adv.employee_id,
        employeeCode: adv.employee?.employee_code ?? "—",
        employeeName: adv.employee?.full_name ?? "Unknown",
        totalApproved: 0,
        totalRecovered: 0,
        outstanding: 0,
        pendingRequests: 0,
      };

      if (adv.status === "Pending") {
        entry.pendingRequests += 1;
      } else if (adv.status !== "Rejected") {
        const approved = Number(adv.approved_amount ?? adv.requested_amount);
        const recovered = Number(adv.recovered_amount);
        entry.totalApproved += approved;
        entry.totalRecovered += recovered;
        entry.outstanding += Math.max(0, approved - recovered);
      }

      map.set(adv.employee_id, entry);
    }

    const q = search.trim().toLowerCase();
    return Array.from(map.values()).filter(
      (b) =>
        !q ||
        b.employeeName.toLowerCase().includes(q) ||
        b.employeeCode.toLowerCase().includes(q)
    );
  }, [employees, advances, search]);

  const totalApproved = advances
    .filter((a) => a.status !== "Pending" && a.status !== "Rejected")
    .reduce(
      (sum, a) => sum + Number(a.approved_amount ?? a.requested_amount),
      0
    );
  const totalRecovered = advances.reduce(
    (sum, a) => sum + Number(a.recovered_amount),
    0
  );
  const pendingRequestCount = advances.filter(
    (a) => a.status === "Pending"
  ).length;

  const columns: Column<DbAdvancePayment>[] = [
    {
      key: "employee",
      header: "Staff Member",
      render: (item) => (
        <div>
          <p className="font-semibold text-foreground">
            {item.employee?.full_name ?? "Unknown"}
          </p>
          <p className="font-mono text-xs text-muted-foreground">
            {item.employee?.employee_code ?? "—"} · {item.entry_source}
          </p>
        </div>
      ),
    },
    {
      key: "reason",
      header: "Reason & Date",
      render: (item) => (
        <div className="max-w-[220px]">
          <p className="truncate text-sm text-foreground">{item.reason}</p>
          <p className="font-mono text-xs text-muted-foreground">
            {item.advance_date}
          </p>
        </div>
      ),
    },
    {
      key: "amount",
      header: "Req / Approved",
      align: "right",
      render: (item) => (
        <div className="text-xs">
          <p className="font-semibold text-foreground">
            {item.approved_amount !== null
              ? formatINR(item.approved_amount)
              : formatINR(item.requested_amount)}
          </p>
          {item.approved_amount !== null &&
            item.approved_amount !== item.requested_amount && (
              <p className="text-muted-foreground">
                Req: {formatINR(item.requested_amount)}
              </p>
            )}
        </div>
      ),
    },
    {
      key: "remaining",
      header: "Recovered / Bal",
      align: "right",
      render: (item) => {
        const base = Number(item.approved_amount ?? item.requested_amount);
        const rem =
          item.status === "Rejected"
            ? 0
            : Math.max(0, base - Number(item.recovered_amount));
        return (
          <div className="text-xs">
            <p className="text-emerald-300">
              {formatINR(item.recovered_amount)} rec
            </p>
            <p className="font-semibold text-amber-300">
              {formatINR(rem)} bal
            </p>
          </div>
        );
      },
    },
    {
      key: "status",
      header: "Status",
      align: "center",
      render: (item) => (
        <Badge
          variant={
            item.status === "Settled"
              ? "success"
              : item.status === "Rejected"
                ? "danger"
                : item.status === "Partially Recovered"
                  ? "info"
                  : item.status === "Approved"
                    ? "purple"
                    : "warning"
          }
        >
          {item.status}
        </Badge>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (item) =>
        item.status === "Pending" ? (
          <Button size="sm" onClick={() => setReviewingAdvance(item)}>
            Review
          </Button>
        ) : item.status !== "Rejected" ? (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setRecoveryAdvance(item)}
          >
            <History className="h-3.5 w-3.5" />
            Recover / History
          </Button>
        ) : (
          <span className="text-xs text-muted-foreground">Rejected</span>
        ),
    },
  ];

  const balanceColumns: Column<EmployeeAdvanceSummary>[] = [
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
      key: "pendingReq",
      header: "Pending Req",
      align: "center",
      render: (b) => (
        <Badge variant={b.pendingRequests > 0 ? "warning" : "default"}>
          {b.pendingRequests}
        </Badge>
      ),
    },
    {
      key: "approved",
      header: "Total Approved",
      align: "right",
      render: (b) => (
        <span className="font-medium text-foreground">
          {formatINR(b.totalApproved)}
        </span>
      ),
    },
    {
      key: "recovered",
      header: "Total Recovered",
      align: "right",
      render: (b) => (
        <span className="text-emerald-300">{formatINR(b.totalRecovered)}</span>
      ),
    },
    {
      key: "outstanding",
      header: "Outstanding Balance",
      align: "right",
      render: (b) => (
        <span className="font-bold text-amber-300">
          {formatINR(b.outstanding)}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Advance Payments"
        description="Approve employee advance requests, add direct advances, and track recovery balances."
        actions={
          <>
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
            <Button size="sm" onClick={() => setDirectModalOpen(true)}>
              <Plus className="h-4 w-4" />
              Add Direct Advance
            </Button>
          </>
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
          label="Total Approved"
          value={formatINR(totalApproved)}
          subtitle={`${pendingRequestCount} pending request(s)`}
          icon={HandCoins}
          tone="purple"
        />
        <StatCard
          label="Recovered"
          value={formatINR(totalRecovered)}
          subtitle="Total advance recoveries"
          icon={IndianRupee}
          tone="emerald"
        />
        <StatCard
          label="Outstanding Balance"
          value={formatINR(Math.max(0, totalApproved - totalRecovered))}
          subtitle="Remaining to recover"
          icon={IndianRupee}
          tone="amber"
        />
      </div>

      <div className="flex flex-col gap-3 rounded-xl border border-border bg-surface/95 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant={activeTab === "records" ? "primary" : "secondary"}
            size="sm"
            onClick={() => setActiveTab("records")}
          >
            Advance Ledger ({filtered.length})
          </Button>
          <Button
            variant={activeTab === "balances" ? "primary" : "secondary"}
            size="sm"
            onClick={() => setActiveTab("balances")}
          >
            <Users className="h-3.5 w-3.5" />
            Employee Balances ({employeeBalances.length})
          </Button>
        </div>

        {activeTab === "records" && (
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">Date:</span>
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="h-9 rounded-lg border border-border bg-surface-elevated px-2.5 text-xs text-foreground focus:border-brand focus:outline-none"
            />
            {dateFilter && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setDateFilter("")}
              >
                Clear
              </Button>
            )}
          </div>
        )}
      </div>

      <SearchFilterBar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search employee name, code, or reason..."
        filterValue={activeTab === "records" ? statusFilter : undefined}
        onFilterChange={
          activeTab === "records" ? setStatusFilter : undefined
        }
        filterOptions={
          activeTab === "records"
            ? [
                { label: "All", value: "ALL" },
                { label: "Pending", value: "Pending" },
                { label: "Approved", value: "Approved" },
                { label: "Partially Recovered", value: "Partially Recovered" },
                { label: "Settled", value: "Settled" },
                { label: "Rejected", value: "Rejected" },
              ]
            : undefined
        }
      />

      {loading ? (
        <div className="flex items-center justify-center rounded-xl border border-border bg-surface/95 py-16 text-sm text-muted-foreground">
          Loading advance records from Supabase...
        </div>
      ) : activeTab === "records" ? (
        <DataTable
          columns={columns}
          data={filtered}
          keyExtractor={(a) => a.id}
          emptyMessage="No advance records match your filters."
        />
      ) : (
        <DataTable
          columns={balanceColumns}
          data={employeeBalances}
          keyExtractor={(b) => b.employeeId}
          emptyMessage="No employee balances found."
        />
      )}

      {directModalOpen && (
        <DirectAdvanceModal
          open={directModalOpen}
          defaultDate={todayStr}
          employees={employees}
          onClose={() => setDirectModalOpen(false)}
          onSubmit={handleDirectAdvanceSubmit}
        />
      )}

      {reviewingAdvance && (
        <ReviewAdvanceModal
          key={reviewingAdvance.id}
          advance={reviewingAdvance}
          onClose={() => setReviewingAdvance(null)}
          onDecision={handleReviewDecision}
        />
      )}

      {recoveryAdvance && (
        <RecoveryModal
          key={recoveryAdvance.id}
          advance={recoveryAdvance}
          defaultDate={todayStr}
          onClose={() => setRecoveryAdvance(null)}
          onSubmit={handleRecordRecovery}
        />
      )}
    </div>
  );
}

export default function AdvancePaymentsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center rounded-xl border border-border bg-surface/95 py-16 text-sm text-muted-foreground">
          Loading advance management...
        </div>
      }
    >
      <AdvancePaymentsContent />
    </Suspense>
  );
}
