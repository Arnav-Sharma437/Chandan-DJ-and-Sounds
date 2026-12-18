"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DataTable,
  PageHeader,
  SearchFilterBar,
  StatCard,
  type Column,
} from "@/components/ui";
import { createClient } from "@/lib/supabase/client";
import { formatINR } from "@/lib/format";
import type {
  DbDailyBookDirection,
  DbDailyBookEntry,
  DbDailyBookEntryType,
  DbDailyBookPaymentMode,
} from "@/types/finance";

const CATEGORIES = [
  "Booking Payment",
  "Equipment Rental",
  "Diesel / Fuel",
  "Staff Payout",
  "Advance / Settlement",
  "Repair & Maintenance",
  "Food & Travel",
  "Miscellaneous",
];

function DailyBookContent() {
  const today = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const currentMonth = today.slice(0, 7);

  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const [selectedDate, setSelectedDate] = useState("");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [modeFilter, setModeFilter] = useState("ALL");
  const [search, setSearch] = useState("");

  const [entries, setEntries] = useState<DbDailyBookEntry[]>([]);
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Form states
  const [entryDate, setEntryDate] = useState(today);
  const [entryType, setEntryType] = useState<DbDailyBookEntryType>("Income");
  const [direction, setDirection] =
    useState<DbDailyBookDirection>("Received");
  const [category, setCategory] = useState("Booking Payment");
  const [amount, setAmount] = useState("");
  const [paymentMode, setPaymentMode] =
    useState<DbDailyBookPaymentMode>("Cash");
  const [notes, setNotes] = useState("");
  const [receiptFile, setReceiptFile] = useState<File | null>(null);

  const fetchMonthEntries = useCallback(async (monthStr: string) => {
    const supabase = createClient();
    const [yearStr, mStr] = monthStr.split("-");
    const lastDay = new Date(Number(yearStr), Number(mStr), 0).getDate();
    const start = `${monthStr}-01`;
    const end = `${monthStr}-${String(lastDay).padStart(2, "0")}`;

    const { data, error: fetchError } = await supabase
      .from("daily_book_entries")
      .select("*")
      .gte("entry_date", start)
      .lte("entry_date", end)
      .order("entry_date", { ascending: false })
      .order("created_at", { ascending: false });

    if (fetchError) throw new Error(fetchError.message);
    const list = (data ?? []) as DbDailyBookEntry[];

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

  const loadEntries = useCallback(
    async (monthStr: string) => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetchMonthEntries(monthStr);
        setEntries(res.list);
        setSignedUrls(res.urlMap);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to load daily book."
        );
      } finally {
        setLoading(false);
      }
    },
    [fetchMonthEntries]
  );

  useEffect(() => {
    let cancelled = false;
    fetchMonthEntries(selectedMonth)
      .then((res) => {
        if (!cancelled) {
          setEntries(res.list);
          setSignedUrls(res.urlMap);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load daily book."
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [fetchMonthEntries, selectedMonth]);

  const handleEntryTypeChange = (nextType: DbDailyBookEntryType) => {
    setEntryType(nextType);
    setDirection(nextType === "Income" ? "Received" : "Given");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedAmount = Number(amount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError("Enter a valid positive amount.");
      return;
    }
    if (!category.trim()) {
      setError("Category is required.");
      return;
    }

    setSubmitting(true);
    setError(null);
    setSuccess(null);

    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Admin session expired.");

      let receiptPath: string | null = null;
      if (receiptFile) {
        const cleanName = receiptFile.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        const path = `daily-book/${Date.now()}-${cleanName}`;
        const { error: uploadError } = await supabase.storage
          .from("receipts")
          .upload(path, receiptFile, { upsert: false });
        if (uploadError) {
          throw new Error(`Receipt upload failed: ${uploadError.message}`);
        }
        receiptPath = path;
      }

      const { error: insertError } = await supabase
        .from("daily_book_entries")
        .insert({
          entry_date: entryDate,
          entry_type: entryType,
          payment_direction: direction,
          category: category.trim(),
          amount: parsedAmount,
          payment_mode: paymentMode,
          receipt_url: receiptPath,
          description: notes.trim() || null,
          recorded_by: user.id,
        });

      if (insertError) throw new Error(insertError.message);

      setAmount("");
      setNotes("");
      setReceiptFile(null);
      setShowForm(false);
      setSuccess("Daily Book transaction recorded.");
      const nextMonth = entryDate.slice(0, 7);
      if (nextMonth !== selectedMonth) {
        setSelectedMonth(nextMonth);
      } else {
        await loadEntries(selectedMonth);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save transaction."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (entry: DbDailyBookEntry) => {
    if (
      !window.confirm(
        `Delete ${entry.entry_type} entry (${entry.category} - ${formatINR(Number(entry.amount))})?`
      )
    ) {
      return;
    }
    try {
      const supabase = createClient();
      const { error: delError } = await supabase
        .from("daily_book_entries")
        .delete()
        .eq("id", entry.id);
      if (delError) throw new Error(delError.message);
      setSuccess("Transaction deleted.");
      await loadEntries(selectedMonth);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to delete entry."
      );
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((item) => {
      const matchesDate = !selectedDate || item.entry_date === selectedDate;
      const matchesType =
        typeFilter === "ALL" || item.entry_type === typeFilter;
      const matchesMode =
        modeFilter === "ALL" || item.payment_mode === modeFilter;
      const matchesSearch =
        !q ||
        item.category.toLowerCase().includes(q) ||
        (item.description ?? "").toLowerCase().includes(q) ||
        item.payment_direction.toLowerCase().includes(q);
      return matchesDate && matchesType && matchesMode && matchesSearch;
    });
  }, [entries, selectedDate, typeFilter, modeFilter, search]);

  const totalIncome = filtered
    .filter((e) => e.entry_type === "Income")
    .reduce((sum, e) => sum + Number(e.amount), 0);
  const totalExpense = filtered
    .filter((e) => e.entry_type === "Expense")
    .reduce((sum, e) => sum + Number(e.amount), 0);
  const closingBalance = totalIncome - totalExpense;

  const columns: Column<DbDailyBookEntry>[] = [
    {
      key: "date",
      header: "Date",
      render: (item) => (
        <span className="font-mono text-xs text-foreground">
          {item.entry_date}
        </span>
      ),
    },
    {
      key: "type",
      header: "Type & Direction",
      render: (item) => (
        <div className="space-y-1">
          <Badge variant={item.entry_type === "Income" ? "success" : "danger"}>
            {item.entry_type === "Income" ? (
              <ArrowDownLeft className="h-3 w-3" />
            ) : (
              <ArrowUpRight className="h-3 w-3" />
            )}
            {item.entry_type}
          </Badge>
          <p className="text-[11px] text-muted-foreground">
            Payment {item.payment_direction}
          </p>
        </div>
      ),
    },
    {
      key: "category",
      header: "Category & Notes",
      render: (item) => (
        <div className="max-w-[260px]">
          <p className="font-medium text-foreground">{item.category}</p>
          {item.description && (
            <p className="truncate text-xs text-muted-foreground">
              {item.description}
            </p>
          )}
        </div>
      ),
    },
    {
      key: "mode",
      header: "Mode",
      align: "center",
      render: (item) => <Badge variant="default">{item.payment_mode}</Badge>,
    },
    {
      key: "amount",
      header: "Amount",
      align: "right",
      render: (item) => (
        <span
          className={`font-semibold ${
            item.entry_type === "Income"
              ? "text-emerald-700"
              : "text-rose-700"
          }`}
        >
          {item.entry_type === "Income" ? "+" : "-"}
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
      key: "action",
      header: "Action",
      align: "right",
      render: (item) => (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => void handleDelete(item)}
          className="text-rose-700 hover:bg-rose-500/10"
        >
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
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void loadEntries(selectedMonth)}
              disabled={loading}
            >
              <RefreshCw
                className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
              />
              Refresh
            </Button>
            <Button size="sm" onClick={() => setShowForm((v) => !v)}>
              <Plus className="h-4 w-4" />
              {showForm ? "Close Form" : "Add Transaction"}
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

      {showForm && (
        <Card>
          <CardHeader>
            <CardTitle>New Daily Book Entry</CardTitle>
            <CardDescription>
              Record income or expense with payment mode and optional receipt.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">
                  Date *
                </label>
                <input
                  type="date"
                  required
                  value={entryDate}
                  onChange={(e) => setEntryDate(e.target.value)}
                  className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">
                  Type *
                </label>
                <select
                  value={entryType}
                  onChange={(e) =>
                    handleEntryTypeChange(
                      e.target.value as DbDailyBookEntryType
                    )
                  }
                  className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground"
                >
                  <option value="Income">Income</option>
                  <option value="Expense">Expense</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">
                  Direction *
                </label>
                <select
                  value={direction}
                  onChange={(e) =>
                    setDirection(e.target.value as DbDailyBookDirection)
                  }
                  className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground"
                >
                  <option value="Received">Payment Received</option>
                  <option value="Given">Payment Given</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">
                  Category *
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">
                  Amount (₹) *
                </label>
                <input
                  type="number"
                  required
                  min="1"
                  step="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="e.g. 5000"
                  className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">
                  Payment Mode *
                </label>
                <select
                  value={paymentMode}
                  onChange={(e) =>
                    setPaymentMode(e.target.value as DbDailyBookPaymentMode)
                  }
                  className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground"
                >
                  <option value="Cash">Cash</option>
                  <option value="UPI">UPI</option>
                  <option value="Bank">Bank</option>
                </select>
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <label className="text-xs font-medium text-muted-foreground">
                  Notes / Description
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Client name, bill number, or transaction details..."
                  className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">
                  Receipt / Screenshot
                </label>
                <label className="flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-dashed border-border bg-surface-elevated px-3 text-xs text-muted-foreground hover:border-brand/50">
                  <Upload className="h-4 w-4 text-violet-500" />
                  <span className="truncate">
                    {receiptFile ? receiptFile.name : "Upload image/PDF"}
                  </span>
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    className="hidden"
                    onChange={(e) =>
                      setReceiptFile(e.target.files?.[0] ?? null)
                    }
                  />
                </label>
              </div>

              <div className="sm:col-span-3 flex justify-end gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setShowForm(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={submitting}>
                  {submitting ? "Saving..." : "Save Transaction"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Total Income"
          value={formatINR(totalIncome)}
          subtitle={selectedDate ? `Date: ${selectedDate}` : `Month: ${selectedMonth}`}
          icon={ArrowDownLeft}
          tone="emerald"
        />
        <StatCard
          label="Total Expenses"
          value={formatINR(totalExpense)}
          subtitle={selectedDate ? `Date: ${selectedDate}` : `Month: ${selectedMonth}`}
          icon={ArrowUpRight}
          tone="rose"
        />
        <StatCard
          label="Closing Balance"
          value={formatINR(closingBalance)}
          subtitle="Income minus expenses"
          icon={BookOpen}
          tone={closingBalance >= 0 ? "purple" : "amber"}
        />
      </div>

      <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-border bg-surface/95 p-3.5">
        <div className="flex items-center gap-1.5">
          <span className="text-xs text-muted-foreground">Month:</span>
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => {
              setSelectedMonth(e.target.value);
              setSelectedDate("");
            }}
            className="h-9 rounded-lg border border-border bg-surface-elevated px-2.5 text-xs text-foreground"
          />
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-xs text-muted-foreground">Date:</span>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="h-9 rounded-lg border border-border bg-surface-elevated px-2.5 text-xs text-foreground"
          />
          {selectedDate && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSelectedDate("")}
            >
              Clear
            </Button>
          )}
        </div>
        <select
          value={modeFilter}
          onChange={(e) => setModeFilter(e.target.value)}
          className="h-9 rounded-lg border border-border bg-surface-elevated px-2.5 text-xs text-foreground"
        >
          <option value="ALL">All Modes</option>
          <option value="Cash">Cash</option>
          <option value="UPI">UPI</option>
          <option value="Bank">Bank</option>
        </select>
      </div>

      <SearchFilterBar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search category, direction, or notes..."
        filterValue={typeFilter}
        onFilterChange={setTypeFilter}
        filterOptions={[
          { label: "All", value: "ALL" },
          { label: "Income", value: "Income" },
          { label: "Expense", value: "Expense" },
        ]}
      />

      {loading ? (
        <div className="rounded-xl border border-border bg-surface/95 py-14 text-center text-sm text-muted-foreground">
          Loading daily book entries...
        </div>
      ) : (
        <DataTable
          columns={columns}
          data={filtered}
          keyExtractor={(item) => item.id}
          emptyMessage="No daily book transactions found."
        />
      )}
    </div>
  );
}

export default function DailyBookPage() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-sm text-muted-foreground">
          Loading daily book...
        </div>
      }
    >
      <DailyBookContent />
    </Suspense>
  );
}
