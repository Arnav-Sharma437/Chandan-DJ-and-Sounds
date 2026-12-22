import React, { useCallback, useEffect, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, BookOpen, ExternalLink, Plus, RefreshCw, Trash2 } from "lucide-react";
import { apiRequest } from "@/lib/api";
import { formatINR } from "@/lib/format";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, DataTable, PageHeader, StatCard, type Column } from "@/components/ui";
import type { DbDailyBookDirection, DbDailyBookEntry, DbDailyBookEntryType, DbDailyBookPaymentMode } from "@/types/finance";

export function DailyBookPage() {
  const today = new Date().toISOString().slice(0, 10);
  const [selectedMonth, setSelectedMonth] = useState(today.slice(0, 7));
  const [entries, setEntries] = useState<DbDailyBookEntry[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [entryDate, setEntryDate] = useState(today);
  const [entryType, setEntryType] = useState<DbDailyBookEntryType>("Income");
  const [direction, setDirection] = useState<DbDailyBookDirection>("Received");
  const [category, setCategory] = useState("Booking Payment");
  const [amount, setAmount] = useState("");
  const [mode, setMode] = useState<DbDailyBookPaymentMode>("Cash");
  const [description, setDescription] = useState("");
  const [receipt, setReceipt] = useState<File | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ entries: DbDailyBookEntry[] }>(`/api/admin/daily-book?month=${selectedMonth}`);
      setEntries(res.entries);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load daily book.");
    } finally {
      setLoading(false);
    }
  }, [selectedMonth]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const form = new FormData();
      form.append("entry_date", entryDate);
      form.append("entry_type", entryType);
      form.append("payment_direction", direction);
      form.append("category", category);
      form.append("amount", amount);
      form.append("payment_mode", mode);
      if (description.trim()) form.append("description", description.trim());
      if (receipt) form.append("receipt", receipt);

      await apiRequest("/api/admin/daily-book", { method: "POST", body: form });
      setAmount("");
      setDescription("");
      setReceipt(null);
      setShowForm(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save transaction.");
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Delete this transaction?")) return;
    await apiRequest(`/api/admin/daily-book/${id}`, { method: "DELETE" });
    await load();
  };

  const totalIncome = entries.filter((e) => e.entry_type === "Income").reduce((s, e) => s + Number(e.amount), 0);
  const totalExpense = entries.filter((e) => e.entry_type === "Expense").reduce((s, e) => s + Number(e.amount), 0);

  const columns: Column<DbDailyBookEntry>[] = [
    { key: "date", header: "Date", render: (e) => <span className="font-mono text-xs text-white">{e.entry_date}</span> },
    {
      key: "type",
      header: "Type",
      render: (e) => (
        <div>
          <Badge variant={e.entry_type === "Income" ? "success" : "danger"}>{e.entry_type}</Badge>
          <p className="mt-0.5 text-[11px] text-muted-foreground">Payment {e.payment_direction}</p>
        </div>
      ),
    },
    {
      key: "cat",
      header: "Category & Notes",
      render: (e) => (
        <div>
          <p className="font-semibold text-white">{e.category}</p>
          {e.description && <p className="text-xs text-muted-foreground">{e.description}</p>}
        </div>
      ),
    },
    { key: "mode", header: "Mode", align: "center", render: (e) => <Badge>{e.payment_mode}</Badge> },
    {
      key: "amt",
      header: "Amount",
      align: "right",
      render: (e) => (
        <span className={`font-bold ${e.entry_type === "Income" ? "text-emerald-400" : "text-rose-400"}`}>
          {e.entry_type === "Income" ? "+" : "-"}{formatINR(Number(e.amount))}
        </span>
      ),
    },
    {
      key: "receipt",
      header: "Receipt",
      align: "center",
      render: (e) =>
        e.receipt_url ? (
          <a href={e.receipt_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-amber-300">
            View <ExternalLink className="h-3 w-3" />
          </a>
        ) : (
          "—"
        ),
    },
    {
      key: "actions",
      header: "Action",
      align: "right",
      render: (e) => (
        <Button variant="ghost" size="sm" onClick={() => void handleDelete(e.id)} className="text-rose-400">
          <Trash2 className="h-3.5 w-3.5" />
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Daily Book (Cashbook)"
        description="Track daily income, expenses, payments received/given, payment modes, and receipts."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <input type="month" value={selectedMonth} onChange={(e) => setSelectedMonth(e.target.value)} className="h-9 rounded-lg border border-border bg-surface-elevated px-2.5 text-xs text-white" />
            <Button variant="secondary" size="sm" onClick={() => void load()} disabled={loading}>
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Refresh
            </Button>
            <Button size="sm" onClick={() => setShowForm((v) => !v)}>
              <Plus className="h-4 w-4" /> Add Entry
            </Button>
          </div>
        }
      />

      {error && <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-300">{error}</div>}

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Total Income" value={formatINR(totalIncome)} icon={ArrowDownLeft} tone="emerald" />
        <StatCard label="Total Expense" value={formatINR(totalExpense)} icon={ArrowUpRight} tone="rose" />
        <StatCard label="Closing Balance" value={formatINR(totalIncome - totalExpense)} icon={BookOpen} tone="purple" />
      </div>

      {showForm && (
        <Card>
          <CardHeader><CardTitle>New Daily Book Transaction</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-3">
              <input type="date" required value={entryDate} onChange={(e) => setEntryDate(e.target.value)} className="h-10 rounded-lg border border-border bg-surface-elevated px-3 text-sm text-white" />
              <select
                value={entryType}
                onChange={(e) => {
                  const t = e.target.value as DbDailyBookEntryType;
                  setEntryType(t);
                  setDirection(t === "Income" ? "Received" : "Given");
                }}
                className="h-10 rounded-lg border border-border bg-surface-elevated px-3 text-sm text-white"
              >
                <option value="Income">Income</option>
                <option value="Expense">Expense</option>
              </select>
              <select value={direction} onChange={(e) => setDirection(e.target.value as DbDailyBookDirection)} className="h-10 rounded-lg border border-border bg-surface-elevated px-3 text-sm text-white">
                <option value="Received">Payment Received</option>
                <option value="Given">Payment Given</option>
              </select>
              <input required value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Category" className="h-10 rounded-lg border border-border bg-surface-elevated px-3 text-sm text-white" />
              <input type="number" step="0.01" required min="1" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Amount (₹)" className="h-10 rounded-lg border border-border bg-surface-elevated px-3 text-sm text-white" />
              <select value={mode} onChange={(e) => setMode(e.target.value as DbDailyBookPaymentMode)} className="h-10 rounded-lg border border-border bg-surface-elevated px-3 text-sm text-white">
                <option value="Cash">Cash</option>
                <option value="UPI">UPI</option>
                <option value="Bank">Bank</option>
              </select>
              <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Notes / Description" className="h-10 rounded-lg border border-border bg-surface-elevated px-3 text-sm text-white sm:col-span-2" />
              <input type="file" accept="image/*,.pdf" onChange={(e) => setReceipt(e.target.files?.[0] ?? null)} className="text-xs text-muted-foreground" />
              <div className="sm:col-span-3 flex justify-end gap-2">
                <Button type="button" variant="secondary" size="sm" onClick={() => setShowForm(false)}>Cancel</Button>
                <Button type="submit" size="sm">Save Entry</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <DataTable columns={columns} data={entries} keyExtractor={(e) => e.id} emptyMessage="No daily book entries." />
    </div>
  );
}
