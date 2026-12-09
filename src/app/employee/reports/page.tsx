"use client";

import React, { Suspense, useMemo, useState } from "react";
import { Download, FileSpreadsheet, FileText } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { fetchMyAssignedBookings } from "@/lib/supabase/bookings";
import { useEmployeePortal } from "@/components/layout/EmployeeShell";
import {
  exportReportToExcel,
  exportReportToPdf,
  type ReportExportPayload,
} from "@/lib/reports/exportReports";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { formatINR } from "@/data/mockData";

type PersonalReportCategory =
  | "attendance"
  | "salary"
  | "advances"
  | "leaves"
  | "petrol"
  | "fines"
  | "bookings"
  | "tasks";

interface ReportRow {
  id: string;
  cells: Array<string | number>;
}

function EmployeeReportsContent() {
  const { context } = useEmployeePortal();
  const employee = context?.employee;

  const currentMonth = useMemo(() => new Date().toISOString().slice(0, 7), []);
  const [category, setCategory] =
    useState<PersonalReportCategory>("attendance");
  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<ReportRow[]>([]);
  const [totalsLine, setTotalsLine] = useState("");
  const [reportTitle, setReportTitle] = useState("");

  const generateReport = async () => {
    if (!employee) return;
    setLoading(true);
    setError(null);

    try {
      const supabase = createClient();
      const monthStart = `${selectedMonth}-01`;
      const [y, m] = selectedMonth.split("-").map(Number);
      const nextMonth = new Date(y, m, 1).toISOString().slice(0, 10);

      if (category === "attendance") {
        const { data, error: err } = await supabase
          .from("attendance_records")
          .select("id, attendance_date, duty_slot, status, remarks")
          .eq("employee_id", employee.id)
          .gte("attendance_date", monthStart)
          .lt("attendance_date", nextMonth)
          .order("attendance_date", { ascending: true });
        if (err) throw new Error(err.message);
        const list = data ?? [];
        const present = list.filter((r) => r.status === "Present").length;
        const half = list.filter((r) => r.status === "Half Day").length;
        setReportTitle(`Personal Attendance Report — ${employee.full_name}`);
        setHeaders(["Date", "Duty Slot", "Status", "Remarks"]);
        setRows(
          list.map((r) => ({
            id: r.id,
            cells: [
              r.attendance_date,
              r.duty_slot,
              r.status,
              r.remarks ?? "—",
            ],
          }))
        );
        setTotalsLine(
          `Total Records: ${list.length} | Working Days: ${
            present + half * 0.5
          }`
        );
      } else if (category === "salary") {
        const { data, error: err } = await supabase
          .from("salary_payments")
          .select("*")
          .eq("employee_id", employee.id)
          .order("salary_month", { ascending: false });
        if (err) throw new Error(err.message);
        const list = data ?? [];
        const totalFinal = list.reduce((s, r) => s + r.final_salary, 0);
        const totalPaid = list.reduce((s, r) => s + r.paid_amount, 0);
        setReportTitle(`Personal Salary Report — ${employee.full_name}`);
        setHeaders([
          "Month",
          "Working Days",
          "Final Salary",
          "Paid",
          "Pending",
          "Status",
        ]);
        setRows(
          list.map((r) => ({
            id: r.id,
            cells: [
              r.salary_month.slice(0, 7),
              r.working_days,
              formatINR(r.final_salary),
              formatINR(r.paid_amount),
              formatINR(r.pending_amount),
              r.status,
            ],
          }))
        );
        setTotalsLine(
          `Total Final: ${formatINR(totalFinal)} | Total Paid: ${formatINR(
            totalPaid
          )}`
        );
      } else if (category === "advances") {
        const { data, error: err } = await supabase
          .from("advance_payments")
          .select("*")
          .eq("employee_id", employee.id)
          .order("advance_date", { ascending: false });
        if (err) throw new Error(err.message);
        const list = data ?? [];
        setReportTitle(`Personal Advance Report — ${employee.full_name}`);
        setHeaders([
          "Date",
          "Requested",
          "Approved",
          "Recovered",
          "Status",
          "Reason",
        ]);
        setRows(
          list.map((r) => ({
            id: r.id,
            cells: [
              r.advance_date,
              formatINR(r.requested_amount),
              r.approved_amount !== null ? formatINR(r.approved_amount) : "—",
              formatINR(r.recovered_amount),
              r.status,
              r.reason,
            ],
          }))
        );
        setTotalsLine(`Total Entries: ${list.length}`);
      } else if (category === "leaves") {
        const { data, error: err } = await supabase
          .from("leave_requests")
          .select("*")
          .eq("employee_id", employee.id)
          .order("from_date", { ascending: false });
        if (err) throw new Error(err.message);
        const list = data ?? [];
        setReportTitle(`Personal Leave History — ${employee.full_name}`);
        setHeaders([
          "From",
          "To",
          "Days",
          "Type",
          "Paid?",
          "Status",
          "Reason",
        ]);
        setRows(
          list.map((r) => ({
            id: r.id,
            cells: [
              r.from_date,
              r.to_date,
              r.days_count,
              r.leave_type,
              r.is_paid_leave ? "Yes" : "No",
              r.status,
              r.reason,
            ],
          }))
        );
        setTotalsLine(`Total Leave Requests: ${list.length}`);
      } else if (category === "petrol") {
        const { data, error: err } = await supabase
          .from("petrol_allowances")
          .select("*")
          .eq("employee_id", employee.id)
          .gte("allowance_date", monthStart)
          .lt("allowance_date", nextMonth)
          .order("allowance_date", { ascending: true });
        if (err) throw new Error(err.message);
        const list = data ?? [];
        const total = list.reduce((s, r) => s + r.amount, 0);
        setReportTitle(`Personal Petrol Allowance — ${employee.full_name}`);
        setHeaders(["Date", "Own Bike", "Qualifying", "Amount", "Notes"]);
        setRows(
          list.map((r) => ({
            id: r.id,
            cells: [
              r.allowance_date,
              r.brought_bike ? "Yes" : "No",
              r.is_qualifying_day ? "Yes" : "No",
              formatINR(r.amount),
              r.notes ?? "—",
            ],
          }))
        );
        setTotalsLine(`Total Petrol Allowance: ${formatINR(total)}`);
      } else if (category === "fines") {
        const { data, error: err } = await supabase
          .from("uniform_fines")
          .select("*")
          .eq("employee_id", employee.id)
          .order("fine_date", { ascending: false });
        if (err) throw new Error(err.message);
        const list = data ?? [];
        const activeTotal = list
          .filter((r) => r.status !== "Waived")
          .reduce((s, r) => s + r.amount, 0);
        setReportTitle(`Personal Uniform Fine Report — ${employee.full_name}`);
        setHeaders(["Date", "Amount", "Status", "Reason"]);
        setRows(
          list.map((r) => ({
            id: r.id,
            cells: [r.fine_date, formatINR(r.amount), r.status, r.reason],
          }))
        );
        setTotalsLine(`Total Active/Deducted Fines: ${formatINR(activeTotal)}`);
      } else if (category === "bookings") {
        const list = await fetchMyAssignedBookings();
        setReportTitle(
          `Personal Assigned Bookings — ${employee.full_name}`
        );
        setHeaders(["Event Date", "Venue", "Start Time", "End Time", "Assigned"]);
        setRows(
          list.map((b) => ({
            id: b.assignment_id,
            cells: [
              b.event_date,
              b.venue,
              b.start_time.slice(0, 5),
              b.end_time.slice(0, 5),
              b.assigned_at.slice(0, 10),
            ],
          }))
        );
        setTotalsLine(`Total Assigned Bookings: ${list.length}`);
      } else if (category === "tasks") {
        const { data, error: err } = await supabase
          .from("off_season_tasks")
          .select("*")
          .eq("assigned_employee_id", employee.id)
          .order("due_date", { ascending: false });
        if (err) throw new Error(err.message);
        const list = data ?? [];
        setReportTitle(`Personal Off-Season Tasks — ${employee.full_name}`);
        setHeaders(["Title", "Category", "Due Date", "Priority", "Status"]);
        setRows(
          list.map((t) => ({
            id: t.id,
            cells: [t.title, t.category, t.due_date, t.priority, t.status],
          }))
        );
        setTotalsLine(`Total Assigned Tasks: ${list.length}`);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to generate report."
      );
    } finally {
      setLoading(false);
    }
  };

  const buildPayload = (): ReportExportPayload => ({
    businessName: "Chandan DJ & Sounds",
    reportTitle: reportTitle || "Personal Employee Report",
    periodLabel: selectedMonth,
    headers,
    rows: rows.map((r) => r.cells),
    totalsLine,
  });

  const tableColumns: Column<ReportRow>[] = headers.map((header, idx) => ({
    key: `col-${idx}`,
    header,
    render: (row) => (
      <span className="text-sm text-foreground">{row.cells[idx]}</span>
    ),
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Personal Reports"
        description="Generate and download PDF or Excel reports for your own records only."
      />

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-sm text-rose-200">
          {error}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Report Filters</CardTitle>
          <CardDescription>
            Select a personal report category and month, then click Generate
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label className="mb-1 block text-xs font-medium text-muted-foreground">
              Report Category
            </label>
            <select
              value={category}
              onChange={(e) =>
                setCategory(e.target.value as PersonalReportCategory)
              }
              className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground"
            >
              <option value="attendance">Monthly Attendance</option>
              <option value="salary">Salary &amp; Payment</option>
              <option value="advances">Advance &amp; Recovery</option>
              <option value="leaves">Leave History</option>
              <option value="petrol">Petrol Allowance</option>
              <option value="fines">Uniform Fines</option>
              <option value="bookings">Assigned Bookings</option>
              <option value="tasks">Off-Season Tasks</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">
              Month (for monthly reports)
            </label>
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="h-10 rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground"
            />
          </div>

          <Button onClick={generateReport} disabled={loading}>
            <Download className="h-4 w-4" />
            {loading ? "Generating..." : "Generate Report"}
          </Button>
        </CardContent>
      </Card>

      {headers.length > 0 && (
        <Card>
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>{reportTitle}</CardTitle>
              <CardDescription>{totalsLine}</CardDescription>
            </div>
            <div className="flex gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => exportReportToPdf(buildPayload())}
              >
                <FileText className="h-4 w-4" />
                Export PDF
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => exportReportToExcel(buildPayload())}
              >
                <FileSpreadsheet className="h-4 w-4" />
                Export Excel
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <DataTable
              columns={tableColumns}
              data={rows}
              keyExtractor={(r) => r.id}
              emptyMessage="No records found for this report."
            />
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export default function EmployeeReportsPage() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-sm text-muted-foreground">
          Loading reports...
        </div>
      }
    >
      <EmployeeReportsContent />
    </Suspense>
  );
}
