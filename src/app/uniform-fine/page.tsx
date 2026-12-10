"use client";

import { Suspense, useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Plus,
  RefreshCw,
  ShieldAlert,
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
import { formatINR } from "@/data/mockData";
import type {
  DbUniformFine,
  SimpleEmployeeOption,
} from "@/types/operations";

interface SalaryOption {
  id: string;
  employee_id: string;
  salary_month: string;
  fine_deduction: number;
}

function UniformFineContent() {
  const todayStr = new Date().toISOString().slice(0, 10);
  const currentMonthStr = todayStr.slice(0, 7);

  const [fines, setFines] = useState<DbUniformFine[]>([]);
  const [employees, setEmployees] = useState<SimpleEmployeeOption[]>([]);
  const [salaries, setSalaries] = useState<SalaryOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const [selectedMonth, setSelectedMonth] = useState(currentMonthStr);
  const [selectedDate, setSelectedDate] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [modalOpen, setModalOpen] = useState(false);
  const [employeeId, setEmployeeId] = useState("");
  const [fineDate, setFineDate] = useState(todayStr);
  const [reason, setReason] = useState("Uniform violation");
  const [submitting, setSubmitting] = useState(false);

  const [linkingFine, setLinkingFine] = useState<DbUniformFine | null>(null);
  const [targetSalaryId, setTargetSalaryId] = useState("");

  const loadData = useCallback(async () => {
    const supabase = createClient();
    const [fineRes, empRes, salRes] = await Promise.all([
      supabase
        .from("uniform_fines")
        .select("*, employee:employees(id, employee_code, full_name)")
        .order("fine_date", { ascending: false }),
      supabase
        .from("employees")
        .select("id, profile_id, employee_code, full_name, status")
        .order("full_name", { ascending: true }),
      supabase
        .from("salary_payments")
        .select("id, employee_id, salary_month, fine_deduction")
        .order("salary_month", { ascending: false }),
    ]);

    if (fineRes.error) throw new Error(fineRes.error.message);
    if (empRes.error) throw new Error(empRes.error.message);
    if (salRes.error) throw new Error(salRes.error.message);

    return {
      fines: (fineRes.data ?? []) as DbUniformFine[],
      employees: (empRes.data ?? []) as SimpleEmployeeOption[],
      salaries: (salRes.data ?? []) as SalaryOption[],
    };
  }, []);

  const refreshData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await loadData();
      setFines(res.fines);
      setEmployees(res.employees);
      setSalaries(res.salaries);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load uniform fines."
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
          setFines(res.fines);
          setEmployees(res.employees);
          setSalaries(res.salaries);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Failed to load uniform fines."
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

  const handleRecordFine = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    if (!employeeId || !fineDate) {
      setError("Employee and fine date are required.");
      return;
    }

    const duplicate = fines.some(
      (f) =>
        f.employee_id === employeeId &&
        f.fine_date === fineDate &&
        f.status !== "Waived"
    );
    if (duplicate) {
      setError(
        `A ₹100 uniform fine already exists for this employee on ${fineDate}.`
      );
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Admin session expired.");

      const { error: insErr } = await supabase.from("uniform_fines").insert({
        employee_id: employeeId,
        fine_date: fineDate,
        amount: 100,
        reason: reason.trim() || "Uniform violation",
        status: "Pending",
        recorded_by: user.id,
      });

      if (insErr) throw new Error(insErr.message);

      setModalOpen(false);
      await refreshData();
      showSuccess(`Recorded ₹100 uniform fine for ${fineDate}.`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to record uniform fine."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleWaiveFine = async (fine: DbUniformFine) => {
    if (fine.status !== "Pending") return;
    setError(null);
    try {
      const supabase = createClient();
      const { error: updErr } = await supabase
        .from("uniform_fines")
        .update({ status: "Waived" })
        .eq("id", fine.id);
      if (updErr) throw new Error(updErr.message);
      await refreshData();
      showSuccess("Fine marked as Waived.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to waive fine.");
    }
  };

  const handleLinkToSalary = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!linkingFine || !targetSalaryId) return;
    if (linkingFine.status !== "Pending" || linkingFine.salary_payment_id) {
      setError("This fine has already been deducted or waived.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const supabase = createClient();
      const { error: fineErr } = await supabase
        .from("uniform_fines")
        .update({
          status: "Deducted",
          salary_payment_id: targetSalaryId,
        })
        .eq("id", linkingFine.id)
        .eq("status", "Pending");

      if (fineErr) throw new Error(fineErr.message);

      const targetSal = salaries.find((s) => s.id === targetSalaryId);
      if (targetSal) {
        const nextFineTotal = Number(targetSal.fine_deduction) + 100;
        await supabase
          .from("salary_payments")
          .update({ fine_deduction: nextFineTotal })
          .eq("id", targetSalaryId);
      }

      setLinkingFine(null);
      await refreshData();
      showSuccess(
        "Fine marked as Deducted and linked to monthly salary without double deduction."
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to link fine to salary."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return fines.filter((f) => {
      const matchesMonth =
        !selectedMonth || f.fine_date.startsWith(selectedMonth);
      const matchesDate = !selectedDate || f.fine_date === selectedDate;
      const matchesStatus =
        statusFilter === "ALL" || f.status === statusFilter;
      const matchesSearch =
        !q ||
        (f.employee?.full_name ?? "").toLowerCase().includes(q) ||
        (f.employee?.employee_code ?? "").toLowerCase().includes(q) ||
        f.reason.toLowerCase().includes(q);
      return matchesMonth && matchesDate && matchesStatus && matchesSearch;
    });
  }, [fines, selectedMonth, selectedDate, statusFilter, search]);

  const pendingTotal = filtered
    .filter((f) => f.status === "Pending")
    .reduce((s, f) => s + Number(f.amount), 0);
  const deductedTotal = filtered
    .filter((f) => f.status === "Deducted")
    .reduce((s, f) => s + Number(f.amount), 0);

  const columns: Column<DbUniformFine>[] = [
    {
      key: "employee",
      header: "Staff Member",
      render: (f) => (
        <div>
          <p className="font-semibold text-foreground">
            {f.employee?.full_name ?? "Unknown"}
          </p>
          <p className="font-mono text-xs text-muted-foreground">
            {f.employee?.employee_code ?? "—"}
          </p>
        </div>
      ),
    },
    {
      key: "date",
      header: "Fine Date",
      render: (f) => (
        <span className="font-mono text-xs text-foreground">{f.fine_date}</span>
      ),
    },
    {
      key: "reason",
      header: "Violation / Remarks",
      render: (f) => (
        <span className="text-xs text-muted-foreground">{f.reason}</span>
      ),
    },
    {
      key: "amount",
      header: "Fine",
      align: "right",
      render: (f) => (
        <span className="font-bold text-foreground">{formatINR(f.amount)}</span>
      ),
    },
    {
      key: "status",
      header: "Status",
      align: "center",
      render: (f) => (
        <Badge
          variant={
            f.status === "Deducted"
              ? "danger"
              : f.status === "Waived"
                ? "success"
                : "warning"
          }
        >
          {f.status}
        </Badge>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (f) =>
        f.status === "Pending" ? (
          <div className="inline-flex items-center gap-1.5">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setLinkingFine(f);
                const empSals = salaries.filter(
                  (s) => s.employee_id === f.employee_id
                );
                setTargetSalaryId(empSals[0]?.id ?? "");
              }}
            >
              Deduct in Salary
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => void handleWaiveFine(f)}
            >
              Waive
            </Button>
          </div>
        ) : (
          <span className="text-xs text-muted-foreground">
            {f.salary_payment_id ? "Linked to Salary" : "—"}
          </span>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Uniform Fines"
        description="Admin-only ₹100 uniform violation fines with duplicate prevention and salary deduction linking."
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
            <Button
              size="sm"
              onClick={() => {
                setEmployeeId(
                  employees.find((e) => e.status === "Active")?.id ??
                    employees[0]?.id ??
                    ""
                );
                setFineDate(todayStr);
                setReason("Uniform violation");
                setModalOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Record ₹100 Fine
            </Button>
          </>
        }
      />

      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-sm text-rose-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      {successMessage && (
        <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-sm text-emerald-800">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
          <span>{successMessage}</span>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Fixed Fine Rate"
          value="₹100"
          subtitle="Summer / Winter uniform rule"
          icon={ShieldAlert}
          tone="purple"
        />
        <StatCard
          label="Pending Fines"
          value={formatINR(pendingTotal)}
          subtitle="Ready to deduct in salary"
          icon={ShieldAlert}
          tone="amber"
        />
        <StatCard
          label="Deducted Total"
          value={formatINR(deductedTotal)}
          subtitle="Linked to salary records"
          icon={ShieldAlert}
          tone="rose"
        />
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-surface/95 p-4">
        <span className="text-xs text-muted-foreground">Month:</span>
        <input
          type="month"
          value={selectedMonth}
          onChange={(e) => setSelectedMonth(e.target.value)}
          className="h-9 rounded-lg border border-border bg-surface-elevated px-2.5 text-xs text-foreground"
        />
        {selectedMonth && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setSelectedMonth("")}
          >
            All Months
          </Button>
        )}
        <span className="ml-2 text-xs text-muted-foreground">Date:</span>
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

      <SearchFilterBar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search employee or violation..."
        filterValue={statusFilter}
        onFilterChange={setStatusFilter}
        filterOptions={[
          { label: "All", value: "ALL" },
          { label: "Pending", value: "Pending" },
          { label: "Deducted", value: "Deducted" },
          { label: "Waived", value: "Waived" },
        ]}
      />

      {loading ? (
        <div className="flex items-center justify-center rounded-xl border border-border bg-surface/95 py-16 text-sm text-muted-foreground">
          Loading uniform fines from Supabase...
        </div>
      ) : (
        <DataTable
          columns={columns}
          data={filtered}
          keyExtractor={(f) => f.id}
          emptyMessage="No uniform fines match your filters."
        />
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-border bg-surface shadow-2xl">
            <div className="flex items-center justify-between border-b border-border px-6 py-4">
              <div>
                <h2 className="text-lg font-semibold text-foreground">
                  Record ₹100 Uniform Fine
                </h2>
                <p className="text-xs text-muted-foreground">
                  Admin-only violation entry. Fixed ₹100 amount.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleRecordFine} className="space-y-4 p-6">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">
                  Employee *
                </label>
                <select
                  required
                  value={employeeId}
                  onChange={(e) => setEmployeeId(e.target.value)}
                  className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground"
                >
                  <option value="" disabled>
                    Select employee...
                  </option>
                  {employees
                    .filter((e) => e.status === "Active")
                    .map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.full_name} ({e.employee_code})
                      </option>
                    ))}
                </select>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted-foreground">
                    Fine Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={fineDate}
                    onChange={(e) => setFineDate(e.target.value)}
                    className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted-foreground">
                    Fixed Amount
                  </label>
                  <input
                    type="text"
                    readOnly
                    value="₹100.00"
                    className="h-10 w-full rounded-lg border border-border bg-surface-elevated/60 px-3 text-sm font-bold text-rose-700"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">
                  Remarks *
                </label>
                <input
                  type="text"
                  required
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Missing T-shirt / hoodie / shoes"
                  className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground"
                />
              </div>

              <div className="flex justify-end gap-2 border-t border-border pt-4">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={submitting}>
                  {submitting ? "Saving..." : "Record ₹100 Fine"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {linkingFine && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-border bg-surface shadow-2xl">
            <div className="flex items-center justify-between border-b border-border px-6 py-4">
              <h2 className="text-base font-semibold text-foreground">
                Deduct Fine in Salary Record
              </h2>
              <button
                type="button"
                onClick={() => setLinkingFine(null)}
                className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleLinkToSalary} className="space-y-4 p-6">
              <p className="text-xs text-muted-foreground">
                Link ₹100 fine ({linkingFine.fine_date}) for{" "}
                <strong className="text-foreground">
                  {linkingFine.employee?.full_name}
                </strong>{" "}
                to a monthly salary record so it is marked Deducted once.
              </p>

              <select
                required
                value={targetSalaryId}
                onChange={(e) => setTargetSalaryId(e.target.value)}
                className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground"
              >
                <option value="" disabled>
                  Select monthly salary record...
                </option>
                {salaries
                  .filter((s) => s.employee_id === linkingFine.employee_id)
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.salary_month.slice(0, 7)} (Current fines:{" "}
                      {formatINR(s.fine_deduction)})
                    </option>
                  ))}
              </select>

              <div className="flex justify-end gap-2 border-t border-border pt-4">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setLinkingFine(null)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={submitting || !targetSalaryId}
                >
                  {submitting ? "Linking..." : "Confirm Deduction"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function UniformFinePage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center rounded-xl border border-border bg-surface/95 py-16 text-sm text-muted-foreground">
          Loading uniform fines...
        </div>
      }
    >
      <UniformFineContent />
    </Suspense>
  );
}
