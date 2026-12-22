"use client";

import { Suspense, useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  Bike,
  CheckCircle2,
  Fuel,
  IndianRupee,
  Plus,
  RefreshCw,
  User,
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
import { formatINR } from "@/lib/format";
import type {
  DbPetrolAllowance,
  SimpleEmployeeOption,
} from "@/types/operations";

function PetrolAllowanceContent() {
  const todayStr = new Date().toISOString().slice(0, 10);
  const currentMonthStr = todayStr.slice(0, 7);

  const [records, setRecords] = useState<DbPetrolAllowance[]>([]);
  const [employees, setEmployees] = useState<SimpleEmployeeOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<"records" | "totals">("records");
  const [selectedMonth, setSelectedMonth] = useState(currentMonthStr);
  const [search, setSearch] = useState("");
  const [bikeFilter, setBikeFilter] = useState("ALL");

  const [modalOpen, setModalOpen] = useState(false);
  const [employeeId, setEmployeeId] = useState("");
  const [allowanceDate, setAllowanceDate] = useState(todayStr);
  const [broughtBike, setBroughtBike] = useState(true);
  const [isQualifyingDay, setIsQualifyingDay] = useState(true);
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    const supabase = createClient();
    const [petRes, empRes] = await Promise.all([
      supabase
        .from("petrol_allowances")
        .select("*, employee:employees(id, employee_code, full_name)")
        .order("allowance_date", { ascending: false }),
      supabase
        .from("employees")
        .select("id, profile_id, employee_code, full_name, status")
        .order("full_name", { ascending: true }),
    ]);

    if (petRes.error) throw new Error(petRes.error.message);
    if (empRes.error) throw new Error(empRes.error.message);

    return {
      records: (petRes.data ?? []) as DbPetrolAllowance[],
      employees: (empRes.data ?? []) as SimpleEmployeeOption[],
    };
  }, []);

  const refreshData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await loadData();
      setRecords(res.records);
      setEmployees(res.employees);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load petrol records."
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
          setRecords(res.records);
          setEmployees(res.employees);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Failed to load petrol records."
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

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    if (!employeeId || !allowanceDate) {
      setError("Employee and date are required.");
      return;
    }

    const duplicate = records.some(
      (r) =>
        r.employee_id === employeeId && r.allowance_date === allowanceDate
    );
    if (duplicate) {
      setError(
        `Petrol allowance already recorded for this employee on ${allowanceDate}.`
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

      const amount = broughtBike && isQualifyingDay ? 40 : 0;

      const { error: insErr } = await supabase
        .from("petrol_allowances")
        .insert({
          employee_id: employeeId,
          allowance_date: allowanceDate,
          brought_bike: broughtBike,
          is_qualifying_day: isQualifyingDay,
          amount,
          notes: notes.trim() || null,
          managed_by: user.id,
        });

      if (insErr) {
        if (insErr.code === "23505") {
          throw new Error(
            "Duplicate entry: petrol allowance already exists for this employee and date."
          );
        }
        throw new Error(insErr.message);
      }

      setModalOpen(false);
      await refreshData();
      showSuccess(
        `Recorded petrol entry (${formatINR(amount)}) for ${allowanceDate}.`
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save petrol record."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records.filter((r) => {
      const matchesMonth =
        !selectedMonth || r.allowance_date.startsWith(selectedMonth);
      const matchesBike =
        bikeFilter === "ALL" ||
        (bikeFilter === "ELIGIBLE" && r.amount === 40) ||
        (bikeFilter === "ZERO" && r.amount === 0);
      const matchesSearch =
        !q ||
        (r.employee?.full_name ?? "").toLowerCase().includes(q) ||
        (r.employee?.employee_code ?? "").toLowerCase().includes(q) ||
        (r.notes ?? "").toLowerCase().includes(q);
      return matchesMonth && matchesBike && matchesSearch;
    });
  }, [records, selectedMonth, bikeFilter, search]);

  const employeeTotals = useMemo(() => {
    const q = search.trim().toLowerCase();
    return employees
      .map((emp) => {
        const empRecords = filtered.filter((r) => r.employee_id === emp.id);
        const bikeDays = empRecords.filter((r) => r.amount === 40).length;
        const totalAmount = empRecords.reduce(
          (sum, r) => sum + Number(r.amount),
          0
        );
        return {
          employeeId: emp.id,
          employeeCode: emp.employee_code,
          employeeName: emp.full_name,
          entries: empRecords.length,
          bikeDays,
          totalAmount,
        };
      })
      .filter(
        (row) =>
          !q ||
          row.employeeName.toLowerCase().includes(q) ||
          row.employeeCode.toLowerCase().includes(q)
      );
  }, [employees, filtered, search]);

  const totalMonthAmount = filtered.reduce((s, r) => s + Number(r.amount), 0);
  const qualifyingDays = filtered.filter((r) => Number(r.amount) === 40).length;

  const columns: Column<DbPetrolAllowance>[] = [
    {
      key: "employee",
      header: "Staff Member",
      render: (r) => (
        <p className="font-semibold text-foreground">
          {r.employee?.full_name ?? "Unknown"}
        </p>
      ),
    },
    {
      key: "date",
      header: "Date",
      render: (r) => (
        <span className="font-mono text-xs text-foreground">
          {r.allowance_date}
        </span>
      ),
    },
    {
      key: "bike",
      header: "Own Bike",
      align: "center",
      render: (r) => (
        <Badge variant={r.brought_bike ? "success" : "default"}>
          {r.brought_bike ? "Brought Bike" : "No Bike"}
        </Badge>
      ),
    },
    {
      key: "qualifying",
      header: "Qualifying Day",
      align: "center",
      render: (r) => (
        <Badge variant={r.is_qualifying_day ? "purple" : "warning"}>
          {r.is_qualifying_day ? "Qualifying" : "Non-Qualifying"}
        </Badge>
      ),
    },
    {
      key: "notes",
      header: "Notes",
      render: (r) => (
        <span className="text-xs text-muted-foreground">
          {r.notes ?? "—"}
        </span>
      ),
    },
    {
      key: "amount",
      header: "Fixed Allowance",
      align: "right",
      render: (r) => (
        <span className="font-bold text-foreground">
          {formatINR(r.amount)}
        </span>
      ),
    },
  ];

  const [busyEmpId, setBusyEmpId] = useState<string | null>(null);

  const handleQuickBikeToday = async (emp: SimpleEmployeeOption) => {
    setBusyEmpId(emp.id);
    setError(null);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Admin session expired.");

      const alreadyToday = records.some(
        (r) => r.employee_id === emp.id && r.allowance_date === todayStr
      );
      if (alreadyToday) {
        throw new Error(`${emp.full_name} already has a petrol entry for today (${todayStr}).`);
      }

      const { error: insertErr } = await supabase
        .from("petrol_allowances")
        .insert({
          employee_id: emp.id,
          allowance_date: todayStr,
          brought_bike: true,
          is_qualifying_day: true,
          amount: 40,
          notes: "Quick ₹40 bike entry",
          managed_by: user.id,
        });

      if (insertErr) throw new Error(insertErr.message);

      await refreshData();
      showSuccess(`Added ₹40 petrol allowance for ${emp.full_name} (${todayStr}).`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to add petrol allowance."
      );
    } finally {
      setBusyEmpId(null);
    }
  };

  const totalColumns: Column<(typeof employeeTotals)[number]>[] = [
    {
      key: "employee",
      header: "Staff Member",
      render: (t) => (
        <p className="font-semibold text-foreground">{t.employeeName}</p>
      ),
    },
    {
      key: "entries",
      header: "Logged Days",
      align: "center",
      render: (t) => <span className="font-mono text-xs">{t.entries}</span>,
    },
    {
      key: "bikeDays",
      header: "₹40 Qualifying Days",
      align: "center",
      render: (t) => <Badge variant="purple">{t.bikeDays}</Badge>,
    },
    {
      key: "totalAmount",
      header: "Total Allowance",
      align: "right",
      render: (t) => (
        <span className="font-bold text-emerald-700">
          {formatINR(t.totalAmount)}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Petrol Allowance"
        description="Fixed ₹40/day allowance only when the employee brings their own bike on a qualifying working day."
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
                setAllowanceDate(todayStr);
                setBroughtBike(true);
                setIsQualifyingDay(true);
                setNotes("");
                setModalOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Record Petrol Entry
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
          label="Fixed Daily Rate"
          value="₹40"
          subtitle="Own bike + qualifying day"
          icon={Bike}
          tone="purple"
        />
        <StatCard
          label="Qualifying Bike Days"
          value={qualifyingDays}
          subtitle={selectedMonth || "All months"}
          icon={Fuel}
          tone="sky"
        />
        <StatCard
          label="Total Allowance"
          value={formatINR(totalMonthAmount)}
          subtitle={selectedMonth || "All months"}
          icon={IndianRupee}
          tone="emerald"
        />
      </div>

      {/* Simple Employee-Wise Petrol Cards (Easy for Non-Tech Staff) */}
      <div className="space-y-3">
        {employees
          .filter((e) => e.status === "Active")
          .map((emp) => {
            const empRecords = filtered.filter((r) => r.employee_id === emp.id);
            const empTotal = empRecords.reduce(
              (sum, r) => sum + Number(r.amount),
              0
            );
            const lastEntryDate = empRecords[0]?.allowance_date ?? "—";
            const loggedToday = records.some(
              (r) => r.employee_id === emp.id && r.allowance_date === todayStr
            );

            return (
              <div
                key={emp.id}
                className="rounded-2xl border border-amber-500/35 bg-surface/95 p-4 shadow-md space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <User className="h-4 w-4 text-amber-400" />
                    <span className="text-base font-semibold text-white">
                      {emp.full_name}
                    </span>
                  </div>
                  <Link
                    href={`/employees/${emp.id}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-amber-300 hover:text-amber-200"
                  >
                    View Details <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>

                <div className="space-y-1.5 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Total Allowance</span>
                    <span className="font-bold text-white">
                      {empTotal > 0 ? formatINR(empTotal) : "₹ —"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Last Entry</span>
                    <span className="font-mono text-xs text-foreground">
                      {lastEntryDate}
                    </span>
                  </div>
                </div>

                <div className="flex justify-end pt-1">
                  {loggedToday ? (
                    <Badge variant="success">Logged Today ({todayStr})</Badge>
                  ) : (
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={busyEmpId === emp.id}
                      onClick={() => void handleQuickBikeToday(emp)}
                    >
                      <Bike className="h-3.5 w-3.5 text-amber-400" />
                      {busyEmpId === emp.id ? "Saving..." : "+ ₹40 Bike Today"}
                    </Button>
                  )}
                </div>
              </div>
            );
          })}

        {/* Confirmed Petrol Rule Card */}
        <div className="rounded-2xl border border-amber-500/45 bg-surface/95 p-4 space-y-2">
          <p className="text-xs font-bold uppercase tracking-wider text-amber-300">
            PETROL RULE
          </p>
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Bike Allowance</span>
            <span className="font-bold text-white">₹40 / qualifying day</span>
          </div>
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Condition</span>
            <span className="font-semibold text-emerald-400">
              Own bike brought (No distance limit)
            </span>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-3 rounded-xl border border-border bg-surface/95 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant={activeTab === "records" ? "primary" : "secondary"}
            size="sm"
            onClick={() => setActiveTab("records")}
          >
            Daily Records ({filtered.length})
          </Button>
          <Button
            variant={activeTab === "totals" ? "primary" : "secondary"}
            size="sm"
            onClick={() => setActiveTab("totals")}
          >
            Employee Totals ({selectedMonth || "All"})
          </Button>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="h-9 rounded-lg border border-border bg-surface-elevated px-2.5 text-xs text-foreground focus:border-brand focus:outline-none"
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
        </div>
      </div>

      <SearchFilterBar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search employee or notes..."
        filterValue={activeTab === "records" ? bikeFilter : undefined}
        onFilterChange={activeTab === "records" ? setBikeFilter : undefined}
        filterOptions={
          activeTab === "records"
            ? [
                { label: "All", value: "ALL" },
                { label: "₹40 Eligible", value: "ELIGIBLE" },
                { label: "₹0 Ineligible", value: "ZERO" },
              ]
            : undefined
        }
      />

      {loading ? (
        <div className="flex items-center justify-center rounded-xl border border-border bg-surface/95 py-16 text-sm text-muted-foreground">
          Loading petrol allowances from Supabase...
        </div>
      ) : activeTab === "records" ? (
        <DataTable
          columns={columns}
          data={filtered}
          keyExtractor={(r) => r.id}
          emptyMessage="No petrol allowance records match your filters."
        />
      ) : (
        <DataTable
          columns={totalColumns}
          data={employeeTotals}
          keyExtractor={(t) => t.employeeId}
        />
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-border bg-surface shadow-2xl">
            <div className="flex items-center justify-between border-b border-border px-6 py-4">
              <div>
                <h2 className="text-lg font-semibold text-foreground">
                  Record Petrol Allowance
                </h2>
                <p className="text-xs text-muted-foreground">
                  Fixed ₹40 when employee brings bike on a qualifying day.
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

            <form onSubmit={handleSubmit} className="space-y-4 p-6 text-sm">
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
                        {e.full_name}
                      </option>
                    ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">
                  Date *
                </label>
                <input
                  type="date"
                  required
                  value={allowanceDate}
                  onChange={(e) => setAllowanceDate(e.target.value)}
                  className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground"
                />
              </div>

              <label className="flex items-center gap-2.5 text-xs text-foreground cursor-pointer">
                <input
                  type="checkbox"
                  checked={broughtBike}
                  onChange={(e) => setBroughtBike(e.target.checked)}
                  className="h-4 w-4 accent-violet-500"
                />
                Employee brought their own bike
              </label>

              <label className="flex items-center gap-2.5 text-xs text-foreground cursor-pointer">
                <input
                  type="checkbox"
                  checked={isQualifyingDay}
                  onChange={(e) => setIsQualifyingDay(e.target.checked)}
                  className="h-4 w-4 accent-violet-500"
                />
                Qualifying working day
              </label>

              <div className="rounded-xl border border-border bg-surface-elevated/60 px-4 py-2.5 text-xs flex items-center justify-between">
                <span className="text-muted-foreground">
                  Calculated Allowance:
                </span>
                <span className="font-bold text-emerald-700">
                  {broughtBike && isQualifyingDay ? "₹40" : "₹0"}
                </span>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">
                  Notes (Optional)
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional remark"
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
                  {submitting ? "Saving..." : "Save Entry"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function PetrolAllowancePage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center rounded-xl border border-border bg-surface/95 py-16 text-sm text-muted-foreground">
          Loading petrol allowances...
        </div>
      }
    >
      <PetrolAllowanceContent />
    </Suspense>
  );
}
