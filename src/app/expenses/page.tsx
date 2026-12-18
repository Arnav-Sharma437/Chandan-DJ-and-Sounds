"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ExternalLink,
  Receipt,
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
import { formatINR } from "@/lib/format";
import type { DbEmployeeExpense, DbExpenseStatus } from "@/types/finance";

function AdminExpensesContent() {
  const currentMonth = new Date().toISOString().slice(0, 7);
  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [expenses, setExpenses] = useState<DbEmployeeExpense[]>([]);
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const fetchExpenses = useCallback(async (monthStr: string) => {
    const supabase = createClient();
    const [yearStr, mStr] = monthStr.split("-");
    const lastDay = new Date(Number(yearStr), Number(mStr), 0).getDate();
    const start = `${monthStr}-01`;
    const end = `${monthStr}-${String(lastDay).padStart(2, "0")}`;

    const { data, error: fetchError } = await supabase
      .from("employee_expenses")
      .select("*, employee:employees(id, full_name, profile_id)")
      .gte("expense_date", start)
      .lte("expense_date", end)
      .order("expense_date", { ascending: false })
      .order("created_at", { ascending: false });

    if (fetchError) throw new Error(fetchError.message);
    const list = (data ?? []) as DbEmployeeExpense[];

    const urlMap: Record<string, string> = {};
    await Promise.all(
      list
        .filter((item) => Boolean(item.receipt_url))
        .map(async (item) => {
          if (!item.receipt_url) return;
          const { data: signed } = await supabase.storage
            .from("receipts")
            .createSignedUrl(item.receipt_url, 3600);
          if (signed?.signedUrl) {
            urlMap[item.id] = signed.signedUrl;
          }
        })
    );
    return { list, urlMap };
  }, []);

  const loadExpenses = useCallback(
    async (monthStr: string) => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetchExpenses(monthStr);
        setExpenses(res.list);
        setSignedUrls(res.urlMap);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to load expenses."
        );
      } finally {
        setLoading(false);
      }
    },
    [fetchExpenses]
  );

  useEffect(() => {
    let cancelled = false;
    fetchExpenses(selectedMonth)
      .then((res) => {
        if (!cancelled) {
          setExpenses(res.list);
          setSignedUrls(res.urlMap);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load expenses."
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [fetchExpenses, selectedMonth]);

  const handleDecision = async (
    expense: DbEmployeeExpense,
    decision: Extract<DbExpenseStatus, "Approved" | "Rejected">
  ) => {
    setBusyId(expense.id);
    setError(null);
    setSuccess(null);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Session expired.");

      const remark =
        decision === "Rejected"
          ? window.prompt("Optional rejection reason:", expense.admin_remarks ?? "") ?? null
          : expense.admin_remarks;

      const { error: updateError } = await supabase
        .from("employee_expenses")
        .update({
          status: decision,
          reviewed_by: user.id,
          reviewed_at: new Date().toISOString(),
          admin_remarks: remark?.trim() || null,
        })
        .eq("id", expense.id);

      if (updateError) throw new Error(updateError.message);

      if (expense.employee?.profile_id) {
        await createNotifications({
          recipientProfileIds: [expense.employee.profile_id],
          title: `Expense ${decision}`,
          message: `Your expense of ${formatINR(Number(expense.amount))} (${expense.description}) on ${expense.expense_date} was ${decision.toLowerCase()}.`,
          type: "expense_decision",
          entityType: "employee_expense",
          entityId: expense.id,
        });
      }

      setSuccess(`Expense ${decision.toLowerCase()} for ${expense.employee?.full_name ?? "employee"}.`);
      await loadExpenses(selectedMonth);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update expense.");
    } finally {
      setBusyId(null);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return expenses.filter((item) => {
      const matchesStatus =
        statusFilter === "ALL" || item.status === statusFilter;
      const matchesSearch =
        !q ||
        (item.employee?.full_name ?? "").toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [expenses, search, statusFilter]);

  const pendingAmount = filtered
    .filter((e) => e.status === "Pending")
    .reduce((sum, e) => sum + Number(e.amount), 0);
  const approvedAmount = filtered
    .filter((e) => e.status === "Approved")
    .reduce((sum, e) => sum + Number(e.amount), 0);

  const columns: Column<DbEmployeeExpense>[] = [
    {
      key: "employee",
      header: "Staff Member",
      render: (item) => (
        <div>
          <p className="font-semibold text-foreground">
            {item.employee?.full_name ?? "Unknown"}
          </p>
          <p className="font-mono text-xs text-muted-foreground">
            {item.expense_date}
          </p>
        </div>
      ),
    },
    {
      key: "description",
      header: "Description",
      render: (item) => (
        <div>
          <p className="text-sm text-foreground">{item.description}</p>
          {item.admin_remarks && (
            <p className="text-xs text-muted-foreground">
              Remark: {item.admin_remarks}
            </p>
          )}
        </div>
      ),
    },
    {
      key: "amount",
      header: "Amount",
      align: "right",
      render: (item) => (
        <span className="font-semibold text-foreground">
          {formatINR(Number(item.amount))}
        </span>
      ),
    },
    {
      key: "receipt",
      header: "Receipt",
      align: "center",
      render: (item) =>
        signedUrls[item.id] ? (
          <a
            href={signedUrls[item.id]}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs font-medium text-violet-700 hover:underline"
          >
            View <ExternalLink className="h-3 w-3" />
          </a>
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        ),
    },
    {
      key: "status",
      header: "Status",
      align: "center",
      render: (item) => (
        <Badge
          variant={
            item.status === "Approved"
              ? "success"
              : item.status === "Rejected"
                ? "danger"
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
          <div className="inline-flex items-center gap-1.5">
            <Button
              size="sm"
              variant="secondary"
              disabled={busyId === item.id}
              onClick={() => void handleDecision(item, "Approved")}
              className="text-emerald-700 hover:bg-emerald-500/10"
            >
              <Check className="h-3.5 w-3.5" />
              Approve
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={busyId === item.id}
              onClick={() => void handleDecision(item, "Rejected")}
              className="text-rose-700 hover:bg-rose-500/10"
            >
              <X className="h-3.5 w-3.5" />
              Reject
            </Button>
          </div>
        ) : (
          <span className="text-xs text-muted-foreground">Reviewed</span>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Employee Expenses"
        description="Review and approve employee-submitted expenses. Approved amounts automatically feed into salary calculations."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="h-9 rounded-lg border border-border bg-surface-elevated px-2.5 text-xs text-foreground"
            />
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void loadExpenses(selectedMonth)}
              disabled={loading}
            >
              <RefreshCw
                className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
              />
              Refresh
            </Button>
          </div>
        }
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

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Pending Expenses"
          value={formatINR(pendingAmount)}
          subtitle="Awaiting Admin approval"
          icon={Receipt}
          tone="amber"
        />
        <StatCard
          label="Approved Expenses"
          value={formatINR(approvedAmount)}
          subtitle="Added to payroll breakdown"
          icon={CheckCircle2}
          tone="emerald"
        />
        <StatCard
          label="Total Claims"
          value={filtered.length}
          subtitle={`Month: ${selectedMonth}`}
          icon={Receipt}
          tone="purple"
        />
      </div>

      <SearchFilterBar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search employee or expense description..."
        filterValue={statusFilter}
        onFilterChange={setStatusFilter}
        filterOptions={[
          { label: "All", value: "ALL" },
          { label: "Pending", value: "Pending" },
          { label: "Approved", value: "Approved" },
          { label: "Rejected", value: "Rejected" },
        ]}
      />

      {loading ? (
        <div className="rounded-xl border border-border bg-surface/95 py-14 text-center text-sm text-muted-foreground">
          Loading employee expenses...
        </div>
      ) : (
        <DataTable
          columns={columns}
          data={filtered}
          keyExtractor={(item) => item.id}
          emptyMessage="No employee expenses found for this month."
        />
      )}
    </div>
  );
}

export default function AdminExpensesPage() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-sm text-muted-foreground">
          Loading employee expenses...
        </div>
      }
    >
      <AdminExpensesContent />
    </Suspense>
  );
}
