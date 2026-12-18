"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Receipt,
  RefreshCw,
  Upload,
} from "lucide-react";
import { useEmployeePortal } from "@/components/layout/EmployeeShell";
import { createClient } from "@/lib/supabase/client";
import { formatINR } from "@/lib/format";
import { PageHeader } from "@/components/ui/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { StatCard } from "@/components/ui/StatCard";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { DataTable, type Column } from "@/components/ui/DataTable";
import type { DbEmployeeExpense } from "@/types/finance";

function EmployeeExpensesContent() {
  const { context } = useEmployeePortal();
  const employee = context?.employee;

  const today = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const [expenses, setExpenses] = useState<DbEmployeeExpense[]>([]);
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [expenseDate, setExpenseDate] = useState(today);
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [receiptFile, setReceiptFile] = useState<File | null>(null);

  const fetchExpenses = useCallback(async (empId: string) => {
    const supabase = createClient();
    const { data, error: fetchError } = await supabase
      .from("employee_expenses")
      .select("*")
      .eq("employee_id", empId)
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

  const loadExpenses = useCallback(async () => {
    if (!employee) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetchExpenses(employee.id);
      setExpenses(res.list);
      setSignedUrls(res.urlMap);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load expenses.");
    } finally {
      setLoading(false);
    }
  }, [employee, fetchExpenses]);

  useEffect(() => {
    if (!employee) return;
    let cancelled = false;
    fetchExpenses(employee.id)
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
  }, [employee, fetchExpenses]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!employee) return;

    const parsedAmount = Number(amount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError("Enter a valid positive expense amount.");
      return;
    }
    if (!description.trim()) {
      setError("Please enter an expense description.");
      return;
    }

    setSubmitting(true);
    setError(null);
    setSuccess(null);

    try {
      const supabase = createClient();
      let receiptPath: string | null = null;

      if (receiptFile) {
        const cleanName = receiptFile.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        const path = `expenses/${employee.id}/${Date.now()}-${cleanName}`;
        const { error: uploadError } = await supabase.storage
          .from("receipts")
          .upload(path, receiptFile, { upsert: false });
        if (uploadError) {
          throw new Error(`Receipt upload failed: ${uploadError.message}`);
        }
        receiptPath = path;
      }

      const { error: insertError } = await supabase
        .from("employee_expenses")
        .insert({
          employee_id: employee.id,
          expense_date: expenseDate,
          amount: parsedAmount,
          description: description.trim(),
          receipt_url: receiptPath,
        });

      if (insertError) {
        throw new Error(insertError.message);
      }

      setAmount("");
      setDescription("");
      setReceiptFile(null);
      setSuccess("Expense submitted for Admin approval.");
      await loadExpenses();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to submit expense."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const approvedTotal = expenses
    .filter((e) => e.status === "Approved")
    .reduce((sum, e) => sum + Number(e.amount), 0);
  const pendingTotal = expenses
    .filter((e) => e.status === "Pending")
    .reduce((sum, e) => sum + Number(e.amount), 0);

  const columns: Column<DbEmployeeExpense>[] = [
    {
      key: "date",
      header: "Date",
      render: (item) => (
        <span className="font-mono text-xs text-foreground">
          {item.expense_date}
        </span>
      ),
    },
    {
      key: "description",
      header: "Description",
      render: (item) => (
        <div>
          <p className="text-sm font-medium text-foreground">
            {item.description}
          </p>
          {item.admin_remarks && (
            <p className="text-xs text-muted-foreground">
              Admin: {item.admin_remarks}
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
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Expenses"
        description="Submit work-related expenses with optional receipts. Approved expenses are added to your salary."
        actions={
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void loadExpenses()}
            disabled={loading}
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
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
          label="Approved Expenses"
          value={formatINR(approvedTotal)}
          subtitle="Included in salary calculation"
          icon={CheckCircle2}
          tone="emerald"
        />
        <StatCard
          label="Pending Approval"
          value={formatINR(pendingTotal)}
          subtitle="Awaiting Admin review"
          icon={Receipt}
          tone="amber"
        />
        <StatCard
          label="Total Entries"
          value={expenses.length}
          subtitle="Submitted expense claims"
          icon={Receipt}
          tone="purple"
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Submit Expense</CardTitle>
          <CardDescription>
            Enter the expense amount, description, date, and optional receipt image.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Expense Date *
              </label>
              <input
                type="date"
                required
                value={expenseDate}
                onChange={(e) => setExpenseDate(e.target.value)}
                className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground focus:border-brand focus:outline-none"
              />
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
                placeholder="e.g. 250"
                className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground focus:border-brand focus:outline-none"
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <label className="text-xs font-medium text-muted-foreground">
                Description *
              </label>
              <input
                type="text"
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g. Cable tape, auto fare for equipment transport, food at site..."
                className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground focus:border-brand focus:outline-none"
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <label className="text-xs font-medium text-muted-foreground">
                Receipt Photo / File (Optional)
              </label>
              <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-border bg-surface-elevated px-3 py-2.5 text-xs text-muted-foreground hover:border-brand/50">
                <Upload className="h-4 w-4 text-violet-500" />
                <span>
                  {receiptFile ? receiptFile.name : "Upload receipt image or PDF"}
                </span>
                <input
                  type="file"
                  accept="image/*,.pdf"
                  className="hidden"
                  onChange={(e) => setReceiptFile(e.target.files?.[0] ?? null)}
                />
              </label>
            </div>

            <div className="sm:col-span-2 flex justify-end">
              <Button type="submit" disabled={submitting}>
                <Receipt className="h-4 w-4" />
                {submitting ? "Submitting..." : "Submit Expense"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <DataTable
        columns={columns}
        data={expenses}
        keyExtractor={(item) => item.id}
        emptyMessage="No expenses submitted yet."
      />
    </div>
  );
}

export default function EmployeeExpensesPage() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-sm text-muted-foreground">
          Loading expenses...
        </div>
      }
    >
      <EmployeeExpensesContent />
    </Suspense>
  );
}
