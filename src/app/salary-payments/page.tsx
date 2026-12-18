"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  Clock,
  IndianRupee,
  Pencil,
  Plus,
  RefreshCw,
  Wallet,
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
  RecordPaymentModal,
  SalaryFormModal,
} from "@/components/salary/SalaryModals";
import { createClient } from "@/lib/supabase/client";
import {
  createFinanceNotification,
  recordSalaryTransactionRpc,
} from "@/lib/supabase/finance";
import { calculateCentralizedSalary } from "@/lib/salary/calculateSalary";
import { formatINR } from "@/lib/format";
import type {
  DbAdvancePayment,
  DbPaymentMode,
  DbSalaryPayment,
  FinanceEmployeeOption,
} from "@/types/finance";

function SalaryPaymentsContent() {
  const today = new Date();
  const todayStr = today.toISOString().slice(0, 10);
  const currentMonthStr = todayStr.slice(0, 7);
  const dayOfMonth = today.getDate();
  const inPaymentWindow = dayOfMonth >= 1 && dayOfMonth <= 5;

  const [salaries, setSalaries] = useState<DbSalaryPayment[]>([]);
  const [employees, setEmployees] = useState<FinanceEmployeeOption[]>([]);
  const [advances, setAdvances] = useState<DbAdvancePayment[]>([]);
  const [attendanceRows, setAttendanceRows] = useState<
    Array<{
      employee_id: string;
      attendance_date: string;
      status: "Present" | "Absent" | "Half Day";
      duty_slot: "Day" | "Night" | "Day + Night";
      work_mode?: "Operational" | "Non-Operational";
      daily_earning?: number;
      bike_brought?: boolean;
    }>
  >([]);
  const [petrolRows, setPetrolRows] = useState<
    Array<{
      employee_id: string;
      allowance_date: string;
      amount: number;
      brought_bike: boolean;
      is_qualifying_day: boolean;
    }>
  >([]);
  const [fineRows, setFineRows] = useState<
    Array<{
      employee_id: string;
      fine_date: string;
      amount: number;
      status: string;
    }>
  >([]);
  const [expenseRows, setExpenseRows] = useState<
    Array<{
      employee_id: string;
      expense_date: string;
      amount: number;
      status: string;
    }>
  >([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const [selectedMonth, setSelectedMonth] = useState(currentMonthStr);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [formOpen, setFormOpen] = useState(false);
  const [formMode, setFormMode] = useState<"create" | "edit">("create");
  const [editingSalary, setEditingSalary] =
    useState<DbSalaryPayment | null>(null);
  const [payingSalary, setPayingSalary] = useState<DbSalaryPayment | null>(
    null
  );

  const loadData = useCallback(async () => {
    const supabase = createClient();
    const [salRes, empRes, advRes, attRes, petRes, fineRes, expRes] =
      await Promise.all([
        supabase
          .from("salary_payments")
          .select(
            "*, employee:employees(id, profile_id, employee_code, full_name), salary_transactions(*)"
          )
          .order("salary_month", { ascending: false })
          .order("created_at", { ascending: false }),
        supabase
          .from("employees")
          .select(
            "id, profile_id, employee_code, full_name, employee_type, monthly_salary, daily_wage, status"
          )
          .order("full_name", { ascending: true }),
        supabase
          .from("advance_payments")
          .select("*")
          .in("status", ["Approved", "Partially Recovered"])
          .order("advance_date", { ascending: true }),
        supabase
          .from("attendance_records")
          .select("employee_id, attendance_date, status, duty_slot, work_mode, daily_earning, bike_brought"),
        supabase
          .from("petrol_allowances")
          .select("employee_id, allowance_date, amount, brought_bike, is_qualifying_day"),
        supabase
          .from("uniform_fines")
          .select("employee_id, fine_date, amount, status"),
        supabase
          .from("employee_expenses")
          .select("employee_id, expense_date, amount, status")
          .eq("status", "Approved"),
      ]);

    if (salRes.error) throw new Error(salRes.error.message);
    if (empRes.error) throw new Error(empRes.error.message);
    if (advRes.error) throw new Error(advRes.error.message);

    return {
      salaries: (salRes.data ?? []) as DbSalaryPayment[],
      employees: (empRes.data ?? []) as FinanceEmployeeOption[],
      advances: (advRes.data ?? []) as DbAdvancePayment[],
      attendanceRows: (attRes.data ?? []) as Array<{
        employee_id: string;
        attendance_date: string;
        status: "Present" | "Absent" | "Half Day";
        duty_slot: "Day" | "Night" | "Day + Night";
        work_mode?: "Operational" | "Non-Operational";
        daily_earning?: number;
        bike_brought?: boolean;
      }>,
      petrolRows: (petRes.data ?? []) as Array<{
        employee_id: string;
        allowance_date: string;
        amount: number;
        brought_bike: boolean;
        is_qualifying_day: boolean;
      }>,
      fineRows: (fineRes.data ?? []) as Array<{
        employee_id: string;
        fine_date: string;
        amount: number;
        status: string;
      }>,
      expenseRows: (expRes.data ?? []) as Array<{
        employee_id: string;
        expense_date: string;
        amount: number;
        status: string;
      }>,
    };
  }, []);

  const refreshData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await loadData();
      setSalaries(res.salaries);
      setEmployees(res.employees);
      setAdvances(res.advances);
      setAttendanceRows(res.attendanceRows);
      setPetrolRows(res.petrolRows);
      setFineRows(res.fineRows);
      setExpenseRows(res.expenseRows);
      setPayingSalary((curr) =>
        curr ? res.salaries.find((s) => s.id === curr.id) ?? null : null
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load salary records."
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
          setSalaries(res.salaries);
          setEmployees(res.employees);
          setAdvances(res.advances);
          setAttendanceRows(res.attendanceRows);
          setPetrolRows(res.petrolRows);
          setFineRows(res.fineRows);
          setExpenseRows(res.expenseRows);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Failed to load salary records."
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

  const handleSalaryFormSubmit = async (values: {
    employee_id: string;
    salary_month: string;
    employee_type_snapshot: "Salary" | "Daily Wages";
    base_rate_snapshot: number;
    working_days: number;
    daily_earnings_total: number;
    night_duty_payment: number;
    petrol_allowance: number;
    approved_expenses_total: number;
    advance_deduction: number;
    fine_deduction: number;
    final_salary: number;
    remarks: string;
  }) => {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) throw new Error("Admin session expired. Please sign in again.");

    if (formMode === "create") {
      const { data: createdSalary, error: insertError } = await supabase
        .from("salary_payments")
        .insert({
          employee_id: values.employee_id,
          salary_month: values.salary_month,
          employee_type_snapshot: values.employee_type_snapshot,
          base_rate_snapshot: values.base_rate_snapshot,
          working_days: values.working_days,
          daily_earnings_total: values.daily_earnings_total,
          night_duty_payment: values.night_duty_payment,
          petrol_allowance: values.petrol_allowance,
          approved_expenses_total: values.approved_expenses_total,
          advance_deduction: values.advance_deduction,
          fine_deduction: values.fine_deduction,
          final_salary: values.final_salary,
          remarks: values.remarks || null,
          processed_by: user.id,
        })
        .select("id")
        .single();

      if (insertError) {
        if (insertError.code === "23505") {
          throw new Error(
            "A salary record for this employee and month already exists."
          );
        }
        throw new Error(insertError.message);
      }

      // Automatically record advance recovery for deducted amount so remaining advance updates
      if (createdSalary?.id && values.advance_deduction > 0) {
        let remainingToRecover = values.advance_deduction;
        const empOpenAdvances = advances.filter(
          (a) => a.employee_id === values.employee_id
        );

        for (const adv of empOpenAdvances) {
          if (remainingToRecover <= 0) break;
          const approved = Number(adv.approved_amount ?? adv.requested_amount);
          const alreadyRecovered = Number(adv.recovered_amount ?? 0);
          const advOutstanding = Math.max(0, approved - alreadyRecovered);
          if (advOutstanding <= 0) continue;

          const recoverNow = Math.min(remainingToRecover, advOutstanding);
          const newRecoveredTotal = alreadyRecovered + recoverNow;
          const nextAdvStatus =
            newRecoveredTotal >= approved ? "Settled" : "Partially Recovered";

          const { error: recErr } = await supabase
            .from("advance_recoveries")
            .insert({
              advance_id: adv.id,
              employee_id: values.employee_id,
              salary_payment_id: createdSalary.id,
              recovered_amount: recoverNow,
              recovery_date: todayStr,
              notes: `Deducted from ${values.salary_month.slice(0, 7)} salary`,
              recorded_by: user.id,
            });

          if (!recErr) {
            await supabase
              .from("advance_payments")
              .update({
                recovered_amount: newRecoveredTotal,
                status: nextAdvStatus,
              })
              .eq("id", adv.id);
          }

          remainingToRecover -= recoverNow;
        }
      }

      setFormOpen(false);
      await refreshData();
      showSuccess("Monthly salary record created.");
      return;
    }

    if (!editingSalary) {
      throw new Error("No salary record selected for editing.");
    }

    const paid = Number(editingSalary.paid_amount);
    const nextPending = values.final_salary - paid;
    const nextStatus =
      nextPending === 0 ? "Paid" : paid > 0 ? "Partial" : "Pending";

    const { error: updateError } = await supabase
      .from("salary_payments")
      .update({
        working_days: values.working_days,
        daily_earnings_total: values.daily_earnings_total,
        night_duty_payment: values.night_duty_payment,
        petrol_allowance: values.petrol_allowance,
        approved_expenses_total: values.approved_expenses_total,
        advance_deduction: values.advance_deduction,
        fine_deduction: values.fine_deduction,
        final_salary: values.final_salary,
        pending_amount: nextPending,
        status: nextStatus,
        remarks: values.remarks || null,
      })
      .eq("id", editingSalary.id);

    if (updateError) {
      throw new Error(updateError.message);
    }

    setFormOpen(false);
    setEditingSalary(null);
    await refreshData();
    showSuccess("Salary record updated (historical snapshot preserved).");
  };

  const handleRecordPayment = async (
    salary: DbSalaryPayment,
    amount: number,
    paymentDate: string,
    paymentMode: DbPaymentMode,
    referenceNote: string
  ) => {
    await recordSalaryTransactionRpc({
      salaryPaymentId: salary.id,
      amount,
      paymentDate,
      paymentMode,
      referenceNote,
    });

    await createFinanceNotification({
      recipientProfileId: salary.employee?.profile_id,
      title: "Salary Payment Recorded",
      message: `Paid ${formatINR(amount)} via ${paymentMode} on ${paymentDate} for ${salary.salary_month.slice(0, 7)}.`,
      type: "salary_payment",
      entityType: "salary_payment",
      entityId: salary.id,
    });

    await refreshData();
    showSuccess(
      `Recorded ${formatINR(amount)} (${paymentMode}) via secure RPC.`
    );
  };

  const outstandingAdvanceByEmployee = useMemo(() => {
    const map: Record<string, number> = {};
    for (const adv of advances) {
      const approved = Number(adv.approved_amount ?? adv.requested_amount);
      const recovered = Number(adv.recovered_amount ?? 0);
      const rem = Math.max(0, approved - recovered);
      map[adv.employee_id] = (map[adv.employee_id] ?? 0) + rem;
    }
    return map;
  }, [advances]);

  const autoComputeFor = useCallback(
    (empId: string, monthStr: string) => {
      const emp = employees.find((e) => e.id === empId);
      const monthAtt = attendanceRows.filter(
        (a) => a.employee_id === empId && a.attendance_date.startsWith(monthStr)
      );
      const petrolAllowance = petrolRows
        .filter(
          (p) =>
            p.employee_id === empId &&
            p.allowance_date.startsWith(monthStr) &&
            p.is_qualifying_day &&
            p.brought_bike
        )
        .reduce((sum, p) => sum + Number(p.amount ?? 0), 0);
      const approvedExpenses = expenseRows
        .filter(
          (ex) =>
            ex.employee_id === empId && ex.expense_date.startsWith(monthStr)
        )
        .reduce((sum, ex) => sum + Number(ex.amount ?? 0), 0);
      const fineDeduction = fineRows
        .filter(
          (f) =>
            f.employee_id === empId &&
            f.fine_date.startsWith(monthStr) &&
            f.status !== "Waived"
        )
        .reduce((sum, f) => sum + Number(f.amount ?? 0), 0);
      const advanceDeduction = outstandingAdvanceByEmployee[empId] ?? 0;

      const calc = calculateCentralizedSalary({
        employeeType: emp?.employee_type ?? "Salary",
        monthlySalary: Number(emp?.monthly_salary ?? 0),
        dailyWage: Number(emp?.daily_wage ?? 0),
        nonOperationalDailyWage: Number(emp?.daily_wage ?? 0),
        attendance: monthAtt,
        nightDutyPayment: 0,
        petrolAllowance,
        approvedExpenses,
        advanceDeduction,
        fineDeduction,
        paidAmount: 0,
      });

      return {
        workingDays: calc.workingDays,
        dailyEarningsTotal:
          emp?.employee_type === "Daily Wages" ? calc.baseEarnings : 0,
        nightDutyPayment: calc.nightDutyPayment,
        petrolAllowance: calc.petrolAllowance,
        approvedExpensesTotal: calc.approvedExpenses,
        fineDeduction: calc.fineDeduction,
        advanceDeduction: calc.advanceDeduction,
        suggestedFinalSalary: calc.finalSalary,
      };
    },
    [
      employees,
      attendanceRows,
      petrolRows,
      expenseRows,
      fineRows,
      outstandingAdvanceByEmployee,
    ]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return salaries.filter((sal) => {
      const matchesMonth =
        !selectedMonth || sal.salary_month.startsWith(selectedMonth);
      const matchesSearch =
        !q || (sal.employee?.full_name ?? "").toLowerCase().includes(q);
      const matchesStatus =
        statusFilter === "ALL" || sal.status === statusFilter;
      return matchesMonth && matchesSearch && matchesStatus;
    });
  }, [salaries, selectedMonth, search, statusFilter]);

  const totalFinal = filtered.reduce(
    (s, r) => s + Number(r.final_salary),
    0
  );
  const totalPaid = filtered.reduce((s, r) => s + Number(r.paid_amount), 0);
  const totalPending = filtered.reduce(
    (s, r) => s + Number(r.pending_amount),
    0
  );

  const columns: Column<DbSalaryPayment>[] = [
    {
      key: "employee",
      header: "Staff & Rate",
      render: (sal) => (
        <div>
          <p className="font-semibold text-foreground">
            {sal.employee?.full_name ?? "Unknown"}
          </p>
          <p className="font-mono text-xs text-muted-foreground">
            {sal.salary_month.slice(0, 7)}
          </p>
          <p className="text-[11px] text-violet-700">
            {sal.employee_type_snapshot} ({formatINR(sal.base_rate_snapshot)})
          </p>
        </div>
      ),
    },
    {
      key: "earnings",
      header: "Work & Allowances",
      align: "right",
      render: (sal) => (
        <div className="text-xs">
          <p className="text-foreground">{sal.working_days} days</p>
          {Number(sal.daily_earnings_total ?? 0) > 0 && (
            <p className="text-violet-700">
              Daily: {formatINR(sal.daily_earnings_total ?? 0)}
            </p>
          )}
          <p className="text-sky-700">
            Night: {formatINR(sal.night_duty_payment)}
          </p>
          <p className="text-emerald-700">
            Petrol: {formatINR(sal.petrol_allowance)}
          </p>
          {Number(sal.approved_expenses_total ?? 0) > 0 && (
            <p className="text-emerald-700">
              Exp: {formatINR(sal.approved_expenses_total ?? 0)}
            </p>
          )}
        </div>
      ),
    },
    {
      key: "deductions",
      header: "Deductions",
      align: "right",
      render: (sal) => {
        const remAdv = outstandingAdvanceByEmployee[sal.employee_id] ?? 0;
        return (
          <div className="text-xs space-y-0.5">
            <p className="text-rose-700">
              Adv: -{formatINR(sal.advance_deduction)}
            </p>
            <p className="text-rose-700">
              Fine: -{formatINR(sal.fine_deduction)}
            </p>
            <p
              className={
                remAdv > 0
                  ? "font-semibold text-amber-700"
                  : "text-emerald-700"
              }
            >
              Rem. Adv: {formatINR(remAdv)}
            </p>
          </div>
        );
      },
    },
    {
      key: "final",
      header: "Final / Paid / Pending",
      align: "right",
      render: (sal) => (
        <div className="text-xs">
          <p className="text-sm font-bold text-foreground">
            {formatINR(sal.final_salary)}
          </p>
          <p className="text-emerald-700">
            Paid: {formatINR(sal.paid_amount)}
          </p>
          <p className="text-amber-700">
            Pend: {formatINR(sal.pending_amount)}
          </p>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      align: "center",
      render: (sal) => (
        <Badge
          variant={
            sal.status === "Paid"
              ? "success"
              : sal.status === "Partial"
                ? "info"
                : "warning"
          }
        >
          {sal.status}
        </Badge>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (sal) => (
        <div className="inline-flex items-center gap-1.5">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setFormMode("edit");
              setEditingSalary(sal);
              setFormOpen(true);
            }}
          >
            <Pencil className="h-3.5 w-3.5" />
            Edit
          </Button>
          <Button size="sm" onClick={() => setPayingSalary(sal)}>
            <Wallet className="h-3.5 w-3.5" />
            {Number(sal.pending_amount) > 0 ? "Pay" : "History"}
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Salary & Payments"
        description="Manage monthly payroll with manual Final Salary entry and atomic Cash/UPI payouts."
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
                setFormMode("create");
                setEditingSalary(null);
                setFormOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Create Salary
            </Button>
          </>
        }
      />

      {/* Payment Window Banner (1st - 5th of Month) */}
      <div
        className={`flex flex-col justify-between gap-2 rounded-xl border p-3.5 text-xs sm:flex-row sm:items-center ${
          inPaymentWindow
            ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-800"
            : "border-brand/35 bg-brand/10 text-violet-800"
        }`}
      >
        <div className="flex items-center gap-2">
          <CalendarClock className="h-4 w-4 shrink-0" />
          <span>
            <strong>Monthly Salary Payment Window:</strong> 1st – 5th of every
            month.
          </span>
        </div>
        <Badge variant={inPaymentWindow ? "success" : "purple"}>
          {inPaymentWindow
            ? "Payment Window Open Now"
            : `Today: Day ${dayOfMonth} (Outside 1st–5th Window)`}
        </Badge>
      </div>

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
          label="Total Final Salary"
          value={formatINR(totalFinal)}
          subtitle={selectedMonth || "All months"}
          icon={IndianRupee}
          tone="purple"
        />
        <StatCard
          label="Paid"
          value={formatINR(totalPaid)}
          subtitle="Recorded via secure RPC"
          icon={CheckCircle2}
          tone="emerald"
        />
        <StatCard
          label="Pending"
          value={formatINR(totalPending)}
          subtitle="Remaining payout"
          icon={Clock}
          tone="amber"
        />
      </div>

      <div className="flex flex-col gap-3 rounded-xl border border-border bg-surface/95 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">Month:</span>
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
        searchPlaceholder="Search employee name..."
        filterValue={statusFilter}
        onFilterChange={setStatusFilter}
        filterOptions={[
          { label: "All", value: "ALL" },
          { label: "Pending", value: "Pending" },
          { label: "Partial", value: "Partial" },
          { label: "Paid", value: "Paid" },
        ]}
      />

      {loading ? (
        <div className="flex items-center justify-center rounded-xl border border-border bg-surface/95 py-16 text-sm text-muted-foreground">
          Loading salary records from Supabase...
        </div>
      ) : (
        <DataTable
          columns={columns}
          data={filtered}
          keyExtractor={(s) => s.id}
          emptyMessage="No salary records found for the selected month or filters."
        />
      )}

      {formOpen && (
        <SalaryFormModal
          key={`${formMode}-${editingSalary?.id ?? "new"}`}
          open={formOpen}
          mode={formMode}
          defaultMonth={selectedMonth || currentMonthStr}
          initialRecord={editingSalary}
          employees={employees}
          outstandingAdvanceByEmployee={outstandingAdvanceByEmployee}
          autoComputeFor={autoComputeFor}
          onClose={() => {
            setFormOpen(false);
            setEditingSalary(null);
          }}
          onSubmit={handleSalaryFormSubmit}
        />
      )}

      {payingSalary && (
        <RecordPaymentModal
          key={payingSalary.id}
          salary={payingSalary}
          defaultDate={todayStr}
          onClose={() => setPayingSalary(null)}
          onPay={handleRecordPayment}
        />
      )}
    </div>
  );
}

export default function SalaryPaymentsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center rounded-xl border border-border bg-surface/95 py-16 text-sm text-muted-foreground">
          Loading salary &amp; payments...
        </div>
      }
    >
      <SalaryPaymentsContent />
    </Suspense>
  );
}
