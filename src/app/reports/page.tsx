"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  BarChart3,
  Download,
  FileSpreadsheet,
  RefreshCw,
} from "lucide-react";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DataTable,
  PageHeader,
  StatCard,
  type Column,
} from "@/components/ui";
import { createClient } from "@/lib/supabase/client";
import {
  exportReportToExcel,
  exportReportToPdf,
} from "@/lib/reports/exportReports";
import { formatINR } from "@/data/mockData";

type ReportCategory =
  | "attendance"
  | "employee_attendance"
  | "salary"
  | "advance"
  | "leave"
  | "petrol"
  | "uniform_fine"
  | "booking"
  | "tasks";

const REPORT_LABELS: Record<ReportCategory, string> = {
  attendance: "1. Attendance Report",
  employee_attendance: "2. Employee-wise Attendance",
  salary: "3. Salary & Payment Report",
  advance: "4. Advance & Recovery Report",
  leave: "5. Leave Report",
  petrol: "6. Petrol Allowance Report",
  uniform_fine: "7. Uniform Fine Report",
  booking: "8. Booking Report",
  tasks: "9. Employee Activity / Off-season Task Report",
};

interface ReportRow {
  id: string;
  cells: Array<string | number>;
}

function ReportsContent() {
  const currentMonthStr = new Date().toISOString().slice(0, 7);

  const [category, setCategory] = useState<ReportCategory>("attendance");
  const [month, setMonth] = useState(currentMonthStr);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [employeeFilter, setEmployeeFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [employees, setEmployees] = useState<
    Array<{ id: string; employee_code: string; full_name: string }>
  >([]);
  const [attendance, setAttendance] = useState<
    Array<{
      id: string;
      employee_id: string;
      attendance_date: string;
      duty_slot: string;
      status: string;
      remarks: string | null;
    }>
  >([]);
  const [salaries, setSalaries] = useState<
    Array<{
      id: string;
      employee_id: string;
      salary_month: string;
      working_days: number;
      final_salary: number;
      paid_amount: number;
      pending_amount: number;
      status: string;
    }>
  >([]);
  const [advances, setAdvances] = useState<
    Array<{
      id: string;
      employee_id: string;
      advance_date: string;
      entry_source: string;
      requested_amount: number;
      approved_amount: number | null;
      recovered_amount: number;
      status: string;
    }>
  >([]);
  const [leaves, setLeaves] = useState<
    Array<{
      id: string;
      employee_id: string;
      leave_type: string;
      from_date: string;
      to_date: string;
      days_count: number;
      is_paid_leave: boolean;
      status: string;
    }>
  >([]);
  const [petrol, setPetrol] = useState<
    Array<{
      id: string;
      employee_id: string;
      allowance_date: string;
      brought_bike: boolean;
      is_qualifying_day: boolean;
      amount: number;
    }>
  >([]);
  const [fines, setFines] = useState<
    Array<{
      id: string;
      employee_id: string;
      fine_date: string;
      amount: number;
      reason: string;
      status: string;
    }>
  >([]);
  const [bookings, setBookings] = useState<
    Array<{
      id: string;
      booking_code: string;
      event_title: string;
      client_name: string;
      event_date: string;
      venue: string;
      amount: number;
      status: string;
    }>
  >([]);
  const [tasks, setTasks] = useState<
    Array<{
      id: string;
      assigned_employee_id: string | null;
      title: string;
      category: string;
      due_date: string;
      priority: string;
      status: string;
    }>
  >([]);

  const loadAll = useCallback(async () => {
    const supabase = createClient();
    const [
      empRes,
      attRes,
      salRes,
      advRes,
      lvRes,
      petRes,
      fineRes,
      bkRes,
      taskRes,
    ] = await Promise.all([
      supabase
        .from("employees")
        .select("id, employee_code, full_name")
        .order("full_name", { ascending: true }),
      supabase
        .from("attendance_records")
        .select(
          "id, employee_id, attendance_date, duty_slot, status, remarks"
        )
        .order("attendance_date", { ascending: false }),
      supabase
        .from("salary_payments")
        .select(
          "id, employee_id, salary_month, working_days, final_salary, paid_amount, pending_amount, status"
        )
        .order("salary_month", { ascending: false }),
      supabase
        .from("advance_payments")
        .select(
          "id, employee_id, advance_date, entry_source, requested_amount, approved_amount, recovered_amount, status"
        )
        .order("advance_date", { ascending: false }),
      supabase
        .from("leave_requests")
        .select(
          "id, employee_id, leave_type, from_date, to_date, days_count, is_paid_leave, status"
        )
        .order("from_date", { ascending: false }),
      supabase
        .from("petrol_allowances")
        .select(
          "id, employee_id, allowance_date, brought_bike, is_qualifying_day, amount"
        )
        .order("allowance_date", { ascending: false }),
      supabase
        .from("uniform_fines")
        .select("id, employee_id, fine_date, amount, reason, status")
        .order("fine_date", { ascending: false }),
      supabase
        .from("bookings")
        .select(
          "id, booking_code, event_title, client_name, event_date, venue, amount, status"
        )
        .order("event_date", { ascending: false }),
      supabase
        .from("off_season_tasks")
        .select(
          "id, assigned_employee_id, title, category, due_date, priority, status"
        )
        .order("due_date", { ascending: false }),
    ]);

    const firstError =
      empRes.error ||
      attRes.error ||
      salRes.error ||
      advRes.error ||
      lvRes.error ||
      petRes.error ||
      fineRes.error ||
      bkRes.error ||
      taskRes.error;
    if (firstError) throw new Error(firstError.message);

    return {
      employees: empRes.data ?? [],
      attendance: attRes.data ?? [],
      salaries: salRes.data ?? [],
      advances: advRes.data ?? [],
      leaves: lvRes.data ?? [],
      petrol: petRes.data ?? [],
      fines: fineRes.data ?? [],
      bookings: bkRes.data ?? [],
      tasks: taskRes.data ?? [],
    };
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const d = await loadAll();
      setEmployees(d.employees);
      setAttendance(d.attendance);
      setSalaries(d.salaries);
      setAdvances(d.advances);
      setLeaves(d.leaves);
      setPetrol(d.petrol);
      setFines(d.fines);
      setBookings(d.bookings);
      setTasks(d.tasks);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load reports.");
    } finally {
      setLoading(false);
    }
  }, [loadAll]);

  useEffect(() => {
    let cancelled = false;
    loadAll()
      .then((d) => {
        if (!cancelled) {
          setEmployees(d.employees);
          setAttendance(d.attendance);
          setSalaries(d.salaries);
          setAdvances(d.advances);
          setLeaves(d.leaves);
          setPetrol(d.petrol);
          setFines(d.fines);
          setBookings(d.bookings);
          setTasks(d.tasks);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load reports."
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [loadAll]);

  const empMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const e of employees) {
      m.set(e.id, `${e.full_name} (${e.employee_code})`);
    }
    return m;
  }, [employees]);

  const matchesDateFilters = useCallback(
    (dateStr: string) => {
      if (month && !dateStr.startsWith(month)) return false;
      if (fromDate && dateStr < fromDate) return false;
      if (toDate && dateStr > toDate) return false;
      return true;
    },
    [month, fromDate, toDate]
  );

  const reportData = useMemo((): {
    headers: string[];
    rows: ReportRow[];
    totalsLine: string;
  } => {
    switch (category) {
      case "attendance": {
        const list = attendance.filter(
          (r) =>
            matchesDateFilters(r.attendance_date) &&
            (employeeFilter === "ALL" || r.employee_id === employeeFilter) &&
            (statusFilter === "ALL" || r.status === statusFilter)
        );
        return {
          headers: ["Employee", "Date", "Duty", "Status", "Remarks"],
          rows: list.map((r) => ({
            id: r.id,
            cells: [
              empMap.get(r.employee_id) ?? "Unknown",
              r.attendance_date,
              r.duty_slot,
              r.status,
              r.remarks ?? "—",
            ],
          })),
          totalsLine: `Total Records: ${list.length} | Present: ${list.filter((r) => r.status === "Present").length} | Half Day: ${list.filter((r) => r.status === "Half Day").length} | Absent: ${list.filter((r) => r.status === "Absent").length}`,
        };
      }
      case "employee_attendance": {
        const list = attendance.filter(
          (r) =>
            matchesDateFilters(r.attendance_date) &&
            (employeeFilter === "ALL" || r.employee_id === employeeFilter)
        );
        const targetEmps =
          employeeFilter === "ALL"
            ? employees
            : employees.filter((e) => e.id === employeeFilter);
        const rows = targetEmps.map((emp) => {
          const er = list.filter((r) => r.employee_id === emp.id);
          const present = er.filter((r) => r.status === "Present").length;
          const half = er.filter((r) => r.status === "Half Day").length;
          const absent = er.filter((r) => r.status === "Absent").length;
          const day = er.filter(
            (r) => r.duty_slot === "Day" && r.status !== "Absent"
          ).length;
          const night = er.filter(
            (r) => r.duty_slot === "Night" && r.status !== "Absent"
          ).length;
          return {
            id: emp.id,
            cells: [
              `${emp.full_name} (${emp.employee_code})`,
              present,
              half,
              absent,
              day,
              night,
              present + half * 0.5,
            ],
          };
        });
        return {
          headers: [
            "Employee",
            "Present",
            "Half Day",
            "Absent",
            "Day Duties",
            "Night Duties",
            "Working Days",
          ],
          rows,
          totalsLine: `Employees: ${rows.length} | Total Entries: ${list.length}`,
        };
      }
      case "salary": {
        const list = salaries.filter(
          (s) =>
            (!month || s.salary_month.startsWith(month)) &&
            (employeeFilter === "ALL" || s.employee_id === employeeFilter) &&
            (statusFilter === "ALL" || s.status === statusFilter)
        );
        const totalFinal = list.reduce((a, b) => a + Number(b.final_salary), 0);
        const totalPaid = list.reduce((a, b) => a + Number(b.paid_amount), 0);
        const totalPend = list.reduce(
          (a, b) => a + Number(b.pending_amount),
          0
        );
        return {
          headers: [
            "Employee",
            "Month",
            "Days",
            "Final Salary",
            "Paid",
            "Pending",
            "Status",
          ],
          rows: list.map((s) => ({
            id: s.id,
            cells: [
              empMap.get(s.employee_id) ?? "Unknown",
              s.salary_month.slice(0, 7),
              s.working_days,
              formatINR(s.final_salary),
              formatINR(s.paid_amount),
              formatINR(s.pending_amount),
              s.status,
            ],
          })),
          totalsLine: `Final: ${formatINR(totalFinal)} | Paid: ${formatINR(totalPaid)} | Pending: ${formatINR(totalPend)}`,
        };
      }
      case "advance": {
        const list = advances.filter(
          (a) =>
            matchesDateFilters(a.advance_date) &&
            (employeeFilter === "ALL" || a.employee_id === employeeFilter) &&
            (statusFilter === "ALL" || a.status === statusFilter)
        );
        const totalApp = list
          .filter((a) => a.status !== "Rejected" && a.status !== "Pending")
          .reduce(
            (s, a) => s + Number(a.approved_amount ?? a.requested_amount),
            0
          );
        const totalRec = list.reduce(
          (s, a) => s + Number(a.recovered_amount),
          0
        );
        return {
          headers: [
            "Employee",
            "Date",
            "Source",
            "Approved",
            "Recovered",
            "Status",
          ],
          rows: list.map((a) => ({
            id: a.id,
            cells: [
              empMap.get(a.employee_id) ?? "Unknown",
              a.advance_date,
              a.entry_source,
              formatINR(a.approved_amount ?? a.requested_amount),
              formatINR(a.recovered_amount),
              a.status,
            ],
          })),
          totalsLine: `Approved: ${formatINR(totalApp)} | Recovered: ${formatINR(totalRec)} | Outstanding: ${formatINR(Math.max(0, totalApp - totalRec))}`,
        };
      }
      case "leave": {
        const list = leaves.filter(
          (l) =>
            matchesDateFilters(l.from_date) &&
            (employeeFilter === "ALL" || l.employee_id === employeeFilter) &&
            (statusFilter === "ALL" || l.status === statusFilter)
        );
        return {
          headers: ["Employee", "Type", "From", "To", "Days", "Paid", "Status"],
          rows: list.map((l) => ({
            id: l.id,
            cells: [
              empMap.get(l.employee_id) ?? "Unknown",
              l.leave_type,
              l.from_date,
              l.to_date,
              l.days_count,
              l.is_paid_leave ? "Yes" : "No",
              l.status,
            ],
          })),
          totalsLine: `Total Leave Requests: ${list.length} | Approved Days: ${list.filter((l) => l.status === "Approved").reduce((s, l) => s + Number(l.days_count), 0)}`,
        };
      }
      case "petrol": {
        const list = petrol.filter(
          (p) =>
            matchesDateFilters(p.allowance_date) &&
            (employeeFilter === "ALL" || p.employee_id === employeeFilter)
        );
        const totalAmt = list.reduce((s, p) => s + Number(p.amount), 0);
        return {
          headers: ["Employee", "Date", "Own Bike", "Qualifying", "Amount"],
          rows: list.map((p) => ({
            id: p.id,
            cells: [
              empMap.get(p.employee_id) ?? "Unknown",
              p.allowance_date,
              p.brought_bike ? "Yes" : "No",
              p.is_qualifying_day ? "Yes" : "No",
              formatINR(p.amount),
            ],
          })),
          totalsLine: `Total Entries: ${list.length} | Total Allowance: ${formatINR(totalAmt)}`,
        };
      }
      case "uniform_fine": {
        const list = fines.filter(
          (f) =>
            matchesDateFilters(f.fine_date) &&
            (employeeFilter === "ALL" || f.employee_id === employeeFilter) &&
            (statusFilter === "ALL" || f.status === statusFilter)
        );
        const totalFines = list
          .filter((f) => f.status !== "Waived")
          .reduce((s, f) => s + Number(f.amount), 0);
        return {
          headers: ["Employee", "Date", "Reason", "Amount", "Status"],
          rows: list.map((f) => ({
            id: f.id,
            cells: [
              empMap.get(f.employee_id) ?? "Unknown",
              f.fine_date,
              f.reason,
              formatINR(f.amount),
              f.status,
            ],
          })),
          totalsLine: `Total Entries: ${list.length} | Active Fines Total: ${formatINR(totalFines)}`,
        };
      }
      case "booking": {
        const list = bookings.filter(
          (b) =>
            matchesDateFilters(b.event_date) &&
            (statusFilter === "ALL" || b.status === statusFilter)
        );
        const totalAmt = list
          .filter((b) => b.status !== "Cancelled")
          .reduce((s, b) => s + Number(b.amount), 0);
        return {
          headers: [
            "Code",
            "Event",
            "Client",
            "Date",
            "Venue",
            "Amount",
            "Status",
          ],
          rows: list.map((b) => ({
            id: b.id,
            cells: [
              b.booking_code,
              b.event_title,
              b.client_name,
              b.event_date,
              b.venue,
              formatINR(b.amount),
              b.status,
            ],
          })),
          totalsLine: `Total Bookings: ${list.length} | Gross Value: ${formatINR(totalAmt)}`,
        };
      }
      case "tasks": {
        const list = tasks.filter(
          (t) =>
            matchesDateFilters(t.due_date) &&
            (employeeFilter === "ALL" ||
              t.assigned_employee_id === employeeFilter) &&
            (statusFilter === "ALL" || t.status === statusFilter)
        );
        return {
          headers: [
            "Task Title",
            "Category",
            "Employee",
            "Due Date",
            "Priority",
            "Status",
          ],
          rows: list.map((t) => ({
            id: t.id,
            cells: [
              t.title,
              t.category,
              t.assigned_employee_id
                ? empMap.get(t.assigned_employee_id) ?? "Unknown"
                : "Unassigned",
              t.due_date,
              t.priority,
              t.status,
            ],
          })),
          totalsLine: `Total Tasks: ${list.length} | Completed: ${list.filter((t) => t.status === "Completed").length}`,
        };
      }
    }
  }, [
    category,
    attendance,
    employees,
    salaries,
    advances,
    leaves,
    petrol,
    fines,
    bookings,
    tasks,
    matchesDateFilters,
    month,
    employeeFilter,
    statusFilter,
    empMap,
  ]);

  const tableColumns: Column<ReportRow>[] = reportData.headers.map(
    (header, idx) => ({
      key: `col-${idx}`,
      header,
      render: (row) => (
        <span className="text-xs text-foreground">{row.cells[idx]}</span>
      ),
    })
  );

  const periodLabel = fromDate || toDate
    ? `${fromDate || "..."} to ${toDate || "..."}`
    : month || "All Time";

  const handleExportPdf = () => {
    exportReportToPdf({
      businessName: "Chandan DJ & Sounds",
      reportTitle: REPORT_LABELS[category],
      periodLabel,
      headers: reportData.headers,
      rows: reportData.rows.map((r) => r.cells),
      totalsLine: reportData.totalsLine,
    });
  };

  const handleExportExcel = () => {
    exportReportToExcel({
      businessName: "Chandan DJ & Sounds",
      reportTitle: REPORT_LABELS[category],
      periodLabel,
      headers: reportData.headers,
      rows: reportData.rows.map((r) => r.cells),
      totalsLine: reportData.totalsLine,
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports & Exports"
        description="Generate real-time operational and financial reports with PDF & Excel downloads."
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void refresh()}
              disabled={loading}
            >
              <RefreshCw
                className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
              />
              Refresh
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={handleExportExcel}
              disabled={loading || reportData.rows.length === 0}
            >
              <FileSpreadsheet className="h-4 w-4" />
              Export Excel
            </Button>
            <Button
              size="sm"
              onClick={handleExportPdf}
              disabled={loading || reportData.rows.length === 0}
            >
              <Download className="h-4 w-4" />
              Export PDF
            </Button>
          </>
        }
      />

      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-sm text-rose-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Active Report"
          value={REPORT_LABELS[category].split(". ")[1]}
          subtitle={periodLabel}
          icon={BarChart3}
          tone="purple"
        />
        <StatCard
          label="Matching Rows"
          value={reportData.rows.length}
          subtitle="Live Supabase records"
          icon={FileSpreadsheet}
          tone="sky"
        />
        <StatCard
          label="Summary"
          value={reportData.totalsLine.split("|")[0]}
          subtitle={reportData.totalsLine}
          icon={Download}
          tone="emerald"
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Report Filters</CardTitle>
          <CardDescription>
            Filter by report category, month, date range, employee, and status
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <select
            value={category}
            onChange={(e) => {
              setCategory(e.target.value as ReportCategory);
              setStatusFilter("ALL");
            }}
            className="h-10 rounded-lg border border-border bg-surface-elevated px-3 text-xs text-foreground"
          >
            {Object.entries(REPORT_LABELS).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>

          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="h-10 rounded-lg border border-border bg-surface-elevated px-3 text-xs text-foreground"
          />

          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            aria-label="From date"
            className="h-10 rounded-lg border border-border bg-surface-elevated px-3 text-xs text-foreground"
          />

          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            aria-label="To date"
            className="h-10 rounded-lg border border-border bg-surface-elevated px-3 text-xs text-foreground"
          />

          <select
            value={employeeFilter}
            onChange={(e) => setEmployeeFilter(e.target.value)}
            className="h-10 rounded-lg border border-border bg-surface-elevated px-3 text-xs text-foreground"
          >
            <option value="ALL">All Employees</option>
            {employees.map((e) => (
              <option key={e.id} value={e.id}>
                {e.full_name} ({e.employee_code})
              </option>
            ))}
          </select>
        </CardContent>
      </Card>

      {loading ? (
        <div className="flex items-center justify-center rounded-xl border border-border bg-surface/95 py-16 text-sm text-muted-foreground">
          Loading report data from Supabase...
        </div>
      ) : (
        <DataTable
          columns={tableColumns}
          data={reportData.rows}
          keyExtractor={(r) => r.id}
          emptyMessage="No records match the selected report filters."
        />
      )}
    </div>
  );
}

export default function ReportsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center rounded-xl border border-border bg-surface/95 py-16 text-sm text-muted-foreground">
          Loading reports...
        </div>
      }
    >
      <ReportsContent />
    </Suspense>
  );
}
