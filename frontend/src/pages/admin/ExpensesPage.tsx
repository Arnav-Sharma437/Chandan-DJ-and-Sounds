import { useCallback, useEffect, useState } from "react";
import { Check, ExternalLink, Receipt, RefreshCw, X } from "lucide-react";
import { apiRequest } from "@/lib/api";
import { formatINR } from "@/lib/format";
import { Badge, Button, DataTable, PageHeader, StatCard, type Column } from "@/components/ui";
import type { DbEmployeeExpense } from "@/types/finance";

export function ExpensesPage() {
  const [expenses, setExpenses] = useState<DbEmployeeExpense[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ expenses: DbEmployeeExpense[] }>("/api/expenses");
      setExpenses(res.expenses);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load expenses.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleReview = async (item: DbEmployeeExpense, status: "Approved" | "Rejected") => {
    setError(null);
    setSuccess(null);
    try {
      await apiRequest(`/api/admin/expenses/${item.id}/review`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setSuccess(`Expense ${status.toLowerCase()}.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update expense.");
    }
  };

  const columns: Column<DbEmployeeExpense>[] = [
    {
      key: "emp",
      header: "Staff Member",
      render: (e) => (
        <div>
          <p className="font-semibold text-white">{e.employee?.full_name ?? "Staff"}</p>
          <p className="font-mono text-xs text-muted-foreground">{e.expense_date}</p>
        </div>
      ),
    },
    { key: "desc", header: "Description", render: (e) => <span className="text-sm text-foreground">{e.description}</span> },
    { key: "amt", header: "Amount", align: "right", render: (e) => <span className="font-bold text-white">{formatINR(Number(e.amount))}</span> },
    {
      key: "receipt",
      header: "Receipt",
      align: "center",
      render: (e) =>
        e.receipt_url ? (
          <a href={e.receipt_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-amber-300 hover:underline">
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
      render: (e) => <Badge variant={e.status === "Approved" ? "success" : e.status === "Rejected" ? "danger" : "warning"}>{e.status}</Badge>,
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (e) =>
        e.status === "Pending" ? (
          <div className="inline-flex gap-1.5">
            <Button size="sm" variant="secondary" onClick={() => void handleReview(e, "Approved")} className="text-emerald-400">
              <Check className="h-3.5 w-3.5" /> Approve
            </Button>
            <Button size="sm" variant="ghost" onClick={() => void handleReview(e, "Rejected")} className="text-rose-400">
              <X className="h-3.5 w-3.5" /> Reject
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
        description="Approve or reject staff expenses. Approved amounts automatically feed into payroll."
        actions={
          <Button variant="secondary" size="sm" onClick={() => void load()} disabled={loading}>
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Refresh
          </Button>
        }
      />

      {error && <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-300">{error}</div>}
      {success && <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-300">{success}</div>}

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Pending" value={formatINR(expenses.filter((e) => e.status === "Pending").reduce((s, e) => s + Number(e.amount), 0))} icon={Receipt} tone="amber" />
        <StatCard label="Approved" value={formatINR(expenses.filter((e) => e.status === "Approved").reduce((s, e) => s + Number(e.amount), 0))} icon={Check} tone="emerald" />
        <StatCard label="Total Claims" value={expenses.length} icon={Receipt} tone="purple" />
      </div>

      <DataTable columns={columns} data={expenses} keyExtractor={(e) => e.id} emptyMessage="No expenses submitted." />
    </div>
  );
}
