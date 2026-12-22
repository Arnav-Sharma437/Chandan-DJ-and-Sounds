import React, { useCallback, useEffect, useState } from "react";
import { Check, CheckCircle2, HandCoins, Plus, RefreshCw, X } from "lucide-react";
import { apiRequest } from "@/lib/api";
import { formatINR } from "@/lib/format";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, DataTable, PageHeader, StatCard, type Column } from "@/components/ui";
import type { DbAdvancePayment } from "@/types/finance";
import type { DbEmployee } from "@/types/employee";

export function AdvancePaymentsPage() {
  const [advances, setAdvances] = useState<DbAdvancePayment[]>([]);
  const [employees, setEmployees] = useState<DbEmployee[]>([]);
  const [loading, setLoading] = useState(true);
  const [showDirect, setShowDirect] = useState(false);
  const [empId, setEmpId] = useState("");
  const [amount, setAmount] = useState("");
  const [advDate, setAdvDate] = useState(new Date().toISOString().slice(0, 10));
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [advRes, empRes] = await Promise.all([
        apiRequest<{ advances: DbAdvancePayment[] }>("/api/advances"),
        apiRequest<{ employees: DbEmployee[] }>("/api/admin/employees"),
      ]);
      setAdvances(advRes.advances);
      const active = empRes.employees.filter((e) => e.status === "Active");
      setEmployees(active);
      if (active[0] && !empId) setEmpId(active[0].id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load advances.");
    } finally {
      setLoading(false);
    }
  }, [empId]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleDirect = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    try {
      await apiRequest("/api/admin/advances/direct", {
        method: "POST",
        body: JSON.stringify({
          employee_id: empId,
          approved_amount: Number(amount),
          advance_date: advDate,
          reason: reason.trim(),
        }),
      });
      setAmount("");
      setReason("");
      setShowDirect(false);
      setSuccess("Direct advance recorded and synced to payroll.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to record advance.");
    }
  };

  const handleReview = async (adv: DbAdvancePayment, decision: "Approved" | "Rejected") => {
    setError(null);
    setSuccess(null);
    try {
      await apiRequest(`/api/admin/advances/${adv.id}/review`, {
        method: "PATCH",
        body: JSON.stringify({
          decision,
          approved_amount: decision === "Approved" ? Number(adv.requested_amount) : undefined,
        }),
      });
      setSuccess(`Advance ${decision.toLowerCase()}.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to review advance.");
    }
  };

  const outstanding = advances
    .filter((a) => a.status === "Approved" || a.status === "Partially Recovered")
    .reduce((s, a) => s + Math.max(0, Number(a.approved_amount ?? a.requested_amount) - Number(a.recovered_amount)), 0);

  const columns: Column<DbAdvancePayment>[] = [
    {
      key: "emp",
      header: "Staff Member",
      render: (a) => (
        <div>
          <p className="font-semibold text-white">{a.employee?.full_name ?? "Staff"}</p>
          <p className="text-xs text-muted-foreground">{a.advance_date} &bull; {a.entry_source}</p>
        </div>
      ),
    },
    {
      key: "reason",
      header: "Reason",
      render: (a) => <span className="text-xs text-foreground">{a.reason}</span>,
    },
    {
      key: "amount",
      header: "Approved / Recovered",
      align: "right",
      render: (a) => (
        <div className="text-xs">
          <p className="font-bold text-white">{formatINR(Number(a.approved_amount ?? a.requested_amount))}</p>
          <p className="text-emerald-400">Rec: {formatINR(Number(a.recovered_amount))}</p>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      align: "center",
      render: (a) => (
        <Badge variant={a.status === "Settled" || a.status === "Approved" ? "success" : a.status === "Rejected" ? "danger" : "warning"}>
          {a.status}
        </Badge>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (a) =>
        a.status === "Pending" ? (
          <div className="inline-flex gap-1.5">
            <Button size="sm" variant="secondary" onClick={() => void handleReview(a, "Approved")} className="text-emerald-400">
              <Check className="h-3.5 w-3.5" /> Approve
            </Button>
            <Button size="sm" variant="ghost" onClick={() => void handleReview(a, "Rejected")} className="text-rose-400">
              <X className="h-3.5 w-3.5" /> Reject
            </Button>
          </div>
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Advance Payments"
        description="Approve employee advance requests, issue direct advances, and track recovery balances."
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={() => void load()} disabled={loading}>
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Refresh
            </Button>
            <Button size="sm" onClick={() => setShowDirect((v) => !v)}>
              <Plus className="h-4 w-4" /> Direct Advance
            </Button>
          </>
        }
      />

      {error && <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-300">{error}</div>}
      {success && <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-300">{success}</div>}

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Pending Requests" value={advances.filter((a) => a.status === "Pending").length} icon={HandCoins} tone="amber" />
        <StatCard label="Outstanding Balance" value={formatINR(outstanding)} icon={HandCoins} tone="rose" />
        <StatCard label="Total Entries" value={advances.length} icon={CheckCircle2} tone="purple" />
      </div>

      {showDirect && (
        <Card>
          <CardHeader><CardTitle>Direct Admin Advance</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleDirect} className="grid gap-4 sm:grid-cols-2">
              <select value={empId} onChange={(e) => setEmpId(e.target.value)} className="h-10 rounded-lg border border-border bg-surface-elevated px-3 text-sm text-white">
                {employees.map((e) => <option key={e.id} value={e.id}>{e.full_name}</option>)}
              </select>
              <input type="number" required min="1" placeholder="Amount (₹)" value={amount} onChange={(e) => setAmount(e.target.value)} className="h-10 rounded-lg border border-border bg-surface-elevated px-3 text-sm text-white" />
              <input type="date" required value={advDate} onChange={(e) => setAdvDate(e.target.value)} className="h-10 rounded-lg border border-border bg-surface-elevated px-3 text-sm text-white" />
              <input required placeholder="Reason" value={reason} onChange={(e) => setReason(e.target.value)} className="h-10 rounded-lg border border-border bg-surface-elevated px-3 text-sm text-white" />
              <div className="sm:col-span-2 flex justify-end gap-2">
                <Button type="button" variant="secondary" size="sm" onClick={() => setShowDirect(false)}>Cancel</Button>
                <Button type="submit" size="sm">Save Advance</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <DataTable columns={columns} data={advances} keyExtractor={(a) => a.id} emptyMessage="No advance records." />
    </div>
  );
}
