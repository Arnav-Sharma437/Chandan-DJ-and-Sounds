import React, { useCallback, useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, IndianRupee, RefreshCw, Wallet } from "lucide-react";
import { apiRequest } from "@/lib/api";
import { formatINR } from "@/lib/format";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, DataTable, PageHeader, StatCard, type Column } from "@/components/ui";
import type { DbPaymentMode, DbSalaryPayment } from "@/types/finance";

export function SalaryPaymentsPage() {
  const [salaries, setSalaries] = useState<DbSalaryPayment[]>([]);
  const [selectedMonth, setSelectedMonth] = useState(new Date().toISOString().slice(0, 7));
  const [paying, setPaying] = useState<DbSalaryPayment | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payDate, setPayDate] = useState(new Date().toISOString().slice(0, 10));
  const [payMode, setPayMode] = useState<DbPaymentMode>("Cash");
  const [refNote, setRefNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ salaries: DbSalaryPayment[] }>("/api/salaries");
      setSalaries(res.salaries);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load salaries.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handlePay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paying) return;
    setError(null);
    setSuccess(null);
    try {
      await apiRequest(`/api/admin/salaries/${paying.id}/transactions`, {
        method: "POST",
        body: JSON.stringify({
          amount: Number(payAmount),
          payment_date: payDate,
          payment_mode: payMode,
          reference_note: refNote.trim() || null,
        }),
      });
      setPaying(null);
      setPayAmount("");
      setRefNote("");
      setSuccess("Salary payment recorded.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Payment failed.");
    }
  };

  const filtered = salaries.filter((s) => !selectedMonth || s.salary_month.startsWith(selectedMonth));

  const columns: Column<DbSalaryPayment>[] = [
    {
      key: "emp",
      header: "Staff & Rate",
      render: (s) => (
        <div>
          <p className="font-semibold text-white">{s.employee?.full_name ?? "Staff"}</p>
          <p className="text-xs text-muted-foreground">{s.salary_month.slice(0, 7)} &bull; {s.employee_type_snapshot}</p>
        </div>
      ),
    },
    {
      key: "breakdown",
      header: "Earnings & Deductions",
      render: (s) => (
        <div className="text-xs space-y-0.5">
          <p className="text-white">{s.working_days} days · Daily: {formatINR(s.daily_earnings_total ?? 0)}</p>
          <p className="text-emerald-400">Petrol: +{formatINR(s.petrol_allowance)} · Exp: +{formatINR(s.approved_expenses_total ?? 0)}</p>
          <p className="text-rose-400">Adv: -{formatINR(s.advance_deduction)} · Fine: -{formatINR(s.fine_deduction)}</p>
        </div>
      ),
    },
    {
      key: "totals",
      header: "Final / Paid / Pending",
      align: "right",
      render: (s) => (
        <div className="text-xs">
          <p className="text-sm font-bold text-white">{formatINR(s.final_salary)}</p>
          <p className="text-emerald-400">Paid: {formatINR(s.paid_amount)}</p>
          <p className="text-amber-300">Pend: {formatINR(s.pending_amount)}</p>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      align: "center",
      render: (s) => (
        <Badge variant={s.status === "Paid" ? "success" : s.status === "Partial" ? "info" : "warning"}>
          {s.status}
        </Badge>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (s) =>
        s.pending_amount > 0 ? (
          <Button
            size="sm"
            onClick={() => {
              setPaying(s);
              setPayAmount(String(s.pending_amount));
            }}
          >
            <Wallet className="h-3.5 w-3.5" /> Pay
          </Button>
        ) : (
          <Badge variant="success">Settled</Badge>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Salary & Payments"
        description="Auto-synced payroll with attendance, petrol, approved expenses, advances, fines, and Cash/UPI payments (1st–5th window)."
        actions={
          <div className="flex items-center gap-2">
            <input type="month" value={selectedMonth} onChange={(e) => setSelectedMonth(e.target.value)} className="h-9 rounded-lg border border-border bg-surface-elevated px-2.5 text-xs text-white" />
            <Button variant="secondary" size="sm" onClick={() => void load()} disabled={loading}>
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Refresh
            </Button>
          </div>
        }
      />

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-sm text-rose-300">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> <span>{error}</span>
        </div>
      )}
      {success && (
        <div className="flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-sm text-emerald-300">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> <span>{success}</span>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Total Final Salary" value={formatINR(filtered.reduce((s, r) => s + Number(r.final_salary), 0))} icon={IndianRupee} tone="purple" />
        <StatCard label="Total Paid" value={formatINR(filtered.reduce((s, r) => s + Number(r.paid_amount), 0))} icon={CheckCircle2} tone="emerald" />
        <StatCard label="Total Pending" value={formatINR(filtered.reduce((s, r) => s + Number(r.pending_amount), 0))} icon={Wallet} tone="amber" />
      </div>

      {paying && (
        <Card className="border-amber-400">
          <CardHeader><CardTitle>Record Payment — {paying.employee?.full_name}</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handlePay} className="grid gap-4 sm:grid-cols-4">
              <input type="number" step="0.01" required max={paying.pending_amount} value={payAmount} onChange={(e) => setPayAmount(e.target.value)} className="h-10 rounded-lg border border-border bg-surface-elevated px-3 text-sm text-white" />
              <input type="date" required value={payDate} onChange={(e) => setPayDate(e.target.value)} className="h-10 rounded-lg border border-border bg-surface-elevated px-3 text-sm text-white" />
              <select value={payMode} onChange={(e) => setPayMode(e.target.value as DbPaymentMode)} className="h-10 rounded-lg border border-border bg-surface-elevated px-3 text-sm text-white">
                <option value="Cash">Cash</option>
                <option value="UPI">UPI</option>
              </select>
              <input placeholder="Reference note (optional)" value={refNote} onChange={(e) => setRefNote(e.target.value)} className="h-10 rounded-lg border border-border bg-surface-elevated px-3 text-sm text-white" />
              <div className="sm:col-span-4 flex justify-end gap-2">
                <Button type="button" variant="secondary" size="sm" onClick={() => setPaying(null)}>Cancel</Button>
                <Button type="submit" size="sm">Confirm Payment</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <DataTable columns={columns} data={filtered} keyExtractor={(s) => s.id} emptyMessage="No salary records for this month." />
    </div>
  );
}
