"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  Bike,
  CalendarCheck,
  CalendarClock,
  Fuel,
  HandCoins,
  IndianRupee,
  MapPin,
  Phone,
  Receipt,
  RefreshCw,
  ShieldAlert,
  UserCheck,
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
  StatCard,
  type Column,
} from "@/components/ui";
import { createClient } from "@/lib/supabase/client";
import { calculateCentralizedSalary } from "@/lib/salary/calculateSalary";
import { formatGpsLocation } from "@/lib/location/gps";
import { formatINR } from "@/lib/format";
import type { DbEmployee } from "@/types/employee";
import type { DbAttendanceRecord } from "@/types/attendance";
import type {
  DbAdvancePayment,
  DbEmployeeExpense,
  DbSalaryPayment,
} from "@/types/finance";
import type {
  DbLeaveRequest,
  DbMonthlyLeaveBalance,
  DbPetrolAllowance,
  DbUniformFine,
} from "@/types/operations";

interface AssignedBookingHistoryRow {
  id: string;
  assigned_at: string;
  booking: {
    id: string;
    event_title: string;
    event_date: string;
    start_time: string;
    end_time: string;
    venue: string;
    status: string;
  } | null;
}

export function EmployeeFullProfileClient({
  employeeId,
}: {
  employeeId: string;
}) {
  const [employee, setEmployee] = useState<DbEmployee | null>(null);
  const [signedPhotoUrl, setSignedPhotoUrl] = useState<string | null>(null);
  const [attendance, setAttendance] = useState<DbAttendanceRecord[]>([]);
  const [leaveBalances, setLeaveBalances] = useState<DbMonthlyLeaveBalance[]>(
    []
  );
  const [leaveRequests, setLeaveRequests] = useState<DbLeaveRequest[]>([]);
  const [advances, setAdvances] = useState<DbAdvancePayment[]>([]);
  const [fines, setFines] = useState<DbUniformFine[]>([]);
  const [petrol, setPetrol] = useState<DbPetrolAllowance[]>([]);
  const [expenses, setExpenses] = useState<DbEmployeeExpense[]>([]);
  const [salaries, setSalaries] = useState<DbSalaryPayment[]>([]);
  const [bookings, setBookings] = useState<AssignedBookingHistoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchProfileData = useCallback(async (empId: string) => {
    const supabase = createClient();

    const { data: empData, error: empErr } = await supabase
      .from("employees")
      .select("*")
      .eq("id", empId)
      .single();

    if (empErr || !empData) {
      throw new Error(empErr?.message ?? "Employee not found.");
    }

    const emp = empData as DbEmployee;
    let photoUrl: string | null = null;
    if (emp.photo_url) {
      const { data: signed } = await supabase.storage
        .from("employee-photos")
        .createSignedUrl(emp.photo_url, 3600);
      photoUrl = signed?.signedUrl ?? null;
    }

    const [
      attRes,
      lbRes,
      lrRes,
      advRes,
      fineRes,
      petRes,
      expRes,
      salRes,
      bkRes,
    ] = await Promise.all([
      supabase
        .from("attendance_records")
        .select("*, booking:bookings(id, booking_code, event_title, venue)")
        .eq("employee_id", empId)
        .order("attendance_date", { ascending: false }),
      supabase
        .from("monthly_leave_balances")
        .select("*")
        .eq("employee_id", empId)
        .order("balance_month", { ascending: false }),
      supabase
        .from("leave_requests")
        .select("*")
        .eq("employee_id", empId)
        .order("created_at", { ascending: false }),
      supabase
        .from("advance_payments")
        .select("*, advance_recoveries(*)")
        .eq("employee_id", empId)
        .order("advance_date", { ascending: false }),
      supabase
        .from("uniform_fines")
        .select("*")
        .eq("employee_id", empId)
        .order("fine_date", { ascending: false }),
      supabase
        .from("petrol_allowances")
        .select("*")
        .eq("employee_id", empId)
        .order("allowance_date", { ascending: false }),
      supabase
        .from("employee_expenses")
        .select("*")
        .eq("employee_id", empId)
        .order("expense_date", { ascending: false }),
      supabase
        .from("salary_payments")
        .select("*")
        .eq("employee_id", empId)
        .order("salary_month", { ascending: false }),
      supabase
        .from("booking_assignments")
        .select(
          "id, assigned_at, booking:bookings(id, event_title, event_date, start_time, end_time, venue, status)"
        )
        .eq("employee_id", empId)
        .order("assigned_at", { ascending: false }),
    ]);

    return {
      emp,
      photoUrl,
      attendance: (attRes.data ?? []) as DbAttendanceRecord[],
      leaveBalances: (lbRes.data ?? []) as DbMonthlyLeaveBalance[],
      leaveRequests: (lrRes.data ?? []) as DbLeaveRequest[],
      advances: (advRes.data ?? []) as DbAdvancePayment[],
      fines: (fineRes.data ?? []) as DbUniformFine[],
      petrol: (petRes.data ?? []) as DbPetrolAllowance[],
      expenses: (expRes.data ?? []) as DbEmployeeExpense[],
      salaries: (salRes.data ?? []) as DbSalaryPayment[],
      bookings:
        ((bkRes.data ?? []) as unknown as AssignedBookingHistoryRow[]) ?? [],
    };
  }, []);

  const loadProfile = useCallback(async () => {
    if (!employeeId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetchProfileData(employeeId);
      setEmployee(res.emp);
      setSignedPhotoUrl(res.photoUrl);
      setAttendance(res.attendance);
      setLeaveBalances(res.leaveBalances);
      setLeaveRequests(res.leaveRequests);
      setAdvances(res.advances);
      setFines(res.fines);
      setPetrol(res.petrol);
      setExpenses(res.expenses);
      setSalaries(res.salaries);
      setBookings(res.bookings);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load employee profile."
      );
    } finally {
      setLoading(false);
    }
  }, [employeeId, fetchProfileData]);

  useEffect(() => {
    if (!employeeId) return;
    let cancelled = false;
    fetchProfileData(employeeId)
      .then((res) => {
        if (!cancelled) {
          setEmployee(res.emp);
          setSignedPhotoUrl(res.photoUrl);
          setAttendance(res.attendance);
          setLeaveBalances(res.leaveBalances);
          setLeaveRequests(res.leaveRequests);
          setAdvances(res.advances);
          setFines(res.fines);
          setPetrol(res.petrol);
          setExpenses(res.expenses);
          setSalaries(res.salaries);
          setBookings(res.bookings);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Failed to load employee profile."
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [employeeId, fetchProfileData]);

  const presentCount = attendance.filter((a) => a.status === "Present").length;
  const absentCount = attendance.filter((a) => a.status === "Absent").length;
  const halfDayCount = attendance.filter((a) => a.status === "Half Day").length;
  const operationalDays = attendance.filter(
    (a) => a.status !== "Absent" && a.work_mode === "Operational"
  ).length;
  const nonOperationalDays = attendance.filter(
    (a) => a.status !== "Absent" && a.work_mode === "Non-Operational"
  ).length;
  const bikeDays = attendance.filter((a) => a.bike_brought);

  const latestLeaveBalance = leaveBalances[0];
  const paidLeaveRemaining = latestLeaveBalance
    ? Math.max(
        0,
        latestLeaveBalance.allocated_paid_leaves -
          latestLeaveBalance.used_paid_leaves
      )
    : 3;
  const casualUnpaidDays = leaveRequests
    .filter((l) => l.status === "Approved" && !l.is_paid_leave)
    .reduce((sum, l) => sum + Number(l.days_count ?? 0), 0);

  const totalAdvanceOutstanding = advances
    .filter((a) => a.status === "Approved" || a.status === "Partially Recovered")
    .reduce((sum, a) => {
      const app = Number(a.approved_amount ?? a.requested_amount);
      return sum + Math.max(0, app - Number(a.recovered_amount ?? 0));
    }, 0);
  const totalAdvanceRecovered = advances.reduce(
    (sum, a) => sum + Number(a.recovered_amount ?? 0),
    0
  );
  const totalFines = fines
    .filter((f) => f.status !== "Waived")
    .reduce((sum, f) => sum + Number(f.amount ?? 0), 0);
  const petrolDatesSet = new Set(petrol.map((p) => p.allowance_date));
  const extraBikeDaysPetrol =
    attendance.filter(
      (a) =>
        a.bike_brought &&
        a.status !== "Absent" &&
        !petrolDatesSet.has(a.attendance_date)
    ).length * 40;
  const totalPetrol =
    petrol
      .filter((p) => p.is_qualifying_day && p.brought_bike)
      .reduce((sum, p) => sum + Number(p.amount ?? 0), 0) +
    extraBikeDaysPetrol;
  const totalApprovedExpenses = expenses
    .filter((e) => e.status === "Approved")
    .reduce((sum, e) => sum + Number(e.amount ?? 0), 0);
  const totalSalaryPaid = salaries.reduce(
    (sum, s) => sum + Number(s.paid_amount ?? 0),
    0
  );
  const totalSalaryPending = salaries.reduce(
    (sum, s) => sum + Number(s.pending_amount ?? 0),
    0
  );

  const currentMonthStr = new Date().toISOString().slice(0, 7);
  const currentMonthAtt = attendance.filter((a) =>
    a.attendance_date.startsWith(currentMonthStr)
  );
  const currentMonthLoggedDays = currentMonthAtt.filter(
    (a) => a.status !== "Absent"
  ).length;
  const currentMonthPaid = salaries
    .filter((s) => s.salary_month.startsWith(currentMonthStr))
    .reduce((sum, s) => sum + Number(s.paid_amount ?? 0), 0);
  const currentMonthNight = salaries
    .filter((s) => s.salary_month.startsWith(currentMonthStr))
    .reduce((sum, s) => sum + Number(s.night_duty_payment ?? 0), 0);
  const currentMonthExtraBikePetrol =
    currentMonthAtt.filter(
      (a) =>
        a.bike_brought &&
        a.status !== "Absent" &&
        !petrolDatesSet.has(a.attendance_date)
    ).length * 40;
  const currentMonthPetrol =
    petrol
      .filter(
        (p) =>
          p.allowance_date.startsWith(currentMonthStr) &&
          p.is_qualifying_day &&
          p.brought_bike
      )
      .reduce((sum, p) => sum + Number(p.amount ?? 0), 0) +
    currentMonthExtraBikePetrol;
  const currentMonthFines = fines
    .filter(
      (f) => f.fine_date.startsWith(currentMonthStr) && f.status !== "Waived"
    )
    .reduce((sum, f) => sum + Number(f.amount ?? 0), 0);
  const currentMonthExpenses = expenses
    .filter(
      (e) =>
        e.expense_date.startsWith(currentMonthStr) && e.status === "Approved"
    )
    .reduce((sum, e) => sum + Number(e.amount ?? 0), 0);

  const liveMonthSalary = employee
    ? calculateCentralizedSalary({
        employeeType: employee.employee_type,
        monthlySalary: Number(employee.monthly_salary ?? 0),
        dailyWage: Number(employee.daily_wage ?? 0),
        nonOperationalDailyWage: Number(
          employee.non_operational_daily_wage ?? employee.daily_wage ?? 0
        ),
        attendance: currentMonthAtt.map((a) => ({
          status: a.status,
          duty_slot: a.duty_slot,
          work_mode: a.work_mode,
          daily_earning: a.daily_earning,
          bike_brought: a.bike_brought,
        })),
        nightDutyPayment: currentMonthNight,
        petrolAllowance: currentMonthPetrol,
        approvedExpenses: currentMonthExpenses,
        advanceDeduction: totalAdvanceOutstanding,
        fineDeduction: currentMonthFines,
        paidAmount: currentMonthPaid,
      })
    : null;

  const attendanceColumns: Column<DbAttendanceRecord>[] = [
    {
      key: "date",
      header: "Date & Duty",
      render: (rec) => (
        <div>
          <p className="font-mono text-xs text-foreground">
            {rec.attendance_date}
          </p>
          <p className="text-[11px] text-muted-foreground">
            {rec.duty_slot} · {rec.work_mode ?? "Operational"}
          </p>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (rec) => (
        <div className="flex flex-wrap items-center gap-1">
          <Badge
            variant={
              rec.status === "Present"
                ? "success"
                : rec.status === "Half Day"
                  ? "warning"
                  : "danger"
            }
          >
            {rec.status}
          </Badge>
          {rec.bike_brought && (
            <Badge variant="info">
              <Bike className="h-3 w-3" /> Bike
            </Badge>
          )}
        </div>
      ),
    },
    {
      key: "times",
      header: "Check-In / Out & GPS",
      render: (rec) => (
        <div className="space-y-0.5 text-xs text-muted-foreground">
          <p className="font-mono">
            In:{" "}
            {rec.check_in_time
              ? new Date(rec.check_in_time).toLocaleTimeString("en-IN", {
                  hour: "2-digit",
                  minute: "2-digit",
                })
              : "—"}{" "}
            <span className="inline-flex items-center gap-0.5 text-[11px]">
              <MapPin className="h-3 w-3 text-violet-500" />
              {formatGpsLocation(
                rec.check_in_lat,
                rec.check_in_lng,
                rec.check_in_location_status
              )}
            </span>
          </p>
          <p className="font-mono">
            Out:{" "}
            {rec.check_out_time
              ? new Date(rec.check_out_time).toLocaleTimeString("en-IN", {
                  hour: "2-digit",
                  minute: "2-digit",
                })
              : "—"}{" "}
            {rec.check_out_time && (
              <span className="inline-flex items-center gap-0.5 text-[11px]">
                <MapPin className="h-3 w-3 text-emerald-500" />
                {formatGpsLocation(
                  rec.check_out_lat,
                  rec.check_out_lng,
                  rec.check_out_location_status
                )}
              </span>
            )}
          </p>
        </div>
      ),
    },
    {
      key: "earning",
      header: "Earning",
      align: "right",
      render: (rec) => (
        <span className="font-mono text-xs font-semibold text-emerald-700">
          {formatINR(Number(rec.daily_earning ?? 0))}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={employee ? employee.full_name : "Employee Profile"}
        description="Complete 360° staff profile: attendance, pay config, leaves, advances, fines, petrol, expenses, and bookings."
        actions={
          <div className="flex items-center gap-2">
            <Link href="/employees">
              <Button variant="secondary" size="sm">
                <ArrowLeft className="h-4 w-4" />
                Back to Employees
              </Button>
            </Link>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void loadProfile()}
              disabled={loading}
            >
              <RefreshCw
                className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
              />
              Refresh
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

      {loading || !employee ? (
        <div className="rounded-xl border border-border bg-surface/95 py-16 text-center text-sm text-muted-foreground">
          Loading complete employee profile...
        </div>
      ) : (
        <>
          <Card>
            <CardContent className="flex flex-col gap-5 p-6 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-4">
                {signedPhotoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={signedPhotoUrl}
                    alt={employee.full_name}
                    className="h-16 w-16 rounded-2xl object-cover ring-2 ring-brand/40"
                  />
                ) : (
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-brand/15 text-lg font-bold text-violet-700">
                    {employee.full_name.slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-xl font-bold text-foreground">
                      {employee.full_name}
                    </h2>
                    <Badge
                      variant={
                        employee.status === "Active" ? "success" : "danger"
                      }
                    >
                      {employee.status}
                    </Badge>
                    <Badge variant="purple">{employee.employee_type}</Badge>
                  </div>
                  <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Phone className="h-3.5 w-3.5" /> {employee.phone} &bull;
                    Joined {employee.joining_date}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {employee.address}
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-border bg-surface-elevated p-4 text-right">
                <p className="text-xs text-muted-foreground">
                  Pay Configuration
                </p>
                {employee.employee_type === "Salary" ? (
                  <p className="text-lg font-bold text-foreground">
                    {formatINR(Number(employee.monthly_salary ?? 0))} / month
                  </p>
                ) : (
                  <div className="space-y-0.5">
                    <p className="text-sm font-bold text-foreground">
                      Operational: {formatINR(Number(employee.daily_wage ?? 0))}
                      /day
                    </p>
                    <p className="text-xs font-medium text-muted-foreground">
                      Non-Operational:{" "}
                      {formatINR(
                        Number(
                          employee.non_operational_daily_wage ??
                            employee.daily_wage ??
                            0
                        )
                      )}
                      /day
                    </p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {liveMonthSalary && (
            <Card className="border-amber-500/45 bg-surface/95">
              <CardHeader>
                <CardTitle className="text-base">
                  Auto-Calculated Current Month Summary ({currentMonthStr})
                </CardTitle>
                <CardDescription>
                  Automatically calculated from attendance logins, daily earnings,
                  petrol, approved expenses, advances, and fines.
                </CardDescription>
              </CardHeader>
              <CardContent className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                <div className="rounded-xl border border-amber-500/25 bg-surface-elevated p-3">
                  <p className="text-[11px] text-muted-foreground">
                    Days Logged In
                  </p>
                  <p className="text-base font-bold text-white">
                    {currentMonthLoggedDays} days
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Working: {liveMonthSalary.workingDays}
                  </p>
                </div>
                <div className="rounded-xl border border-amber-500/25 bg-surface-elevated p-3">
                  <p className="text-[11px] text-muted-foreground">
                    Base / Daily Earned
                  </p>
                  <p className="text-base font-bold text-emerald-400">
                    {formatINR(liveMonthSalary.baseEarnings)}
                  </p>
                </div>
                <div className="rounded-xl border border-amber-500/25 bg-surface-elevated p-3">
                  <p className="text-[11px] text-muted-foreground">
                    Petrol + Expenses
                  </p>
                  <p className="text-base font-bold text-emerald-400">
                    +{formatINR(liveMonthSalary.petrolAllowance + liveMonthSalary.approvedExpenses)}
                  </p>
                </div>
                <div className="rounded-xl border border-amber-500/25 bg-surface-elevated p-3">
                  <p className="text-[11px] text-muted-foreground">
                    Adv + Fine Due
                  </p>
                  <p className="text-base font-bold text-rose-400">
                    -{formatINR(liveMonthSalary.totalDeductions)}
                  </p>
                </div>
                <div className="rounded-xl border border-amber-500/25 bg-surface-elevated p-3">
                  <p className="text-[11px] text-muted-foreground">
                    Paid This Month
                  </p>
                  <p className="text-base font-bold text-white">
                    {formatINR(liveMonthSalary.paidAmount)}
                  </p>
                </div>
                <div className="rounded-xl border border-rose-500/45 bg-rose-500/10 p-3">
                  <p className="text-[11px] text-rose-300">
                    Auto Pending Salary
                  </p>
                  <p className="text-base font-bold text-white">
                    {formatINR(liveMonthSalary.remainingBalance)}
                  </p>
                </div>
              </CardContent>
            </Card>
          )}

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Present / Half / Absent"
              value={`${presentCount} / ${halfDayCount} / ${absentCount}`}
              subtitle={`Op: ${operationalDays} days · Non-Op: ${nonOperationalDays} days`}
              icon={UserCheck}
              tone="emerald"
            />
            <StatCard
              label="Leave Balances"
              value={`${paidLeaveRemaining} Paid Left`}
              subtitle={`Casual/Unpaid Taken: ${casualUnpaidDays} days`}
              icon={CalendarCheck}
              tone="amber"
            />
            <StatCard
              label="Salary Paid / Pending"
              value={formatINR(totalSalaryPaid)}
              subtitle={`Pending: ${formatINR(totalSalaryPending)}`}
              icon={IndianRupee}
              tone="purple"
            />
            <StatCard
              label="Advance Due / Recovered"
              value={formatINR(totalAdvanceOutstanding)}
              subtitle={`Recovered: ${formatINR(totalAdvanceRecovered)}`}
              icon={HandCoins}
              tone="rose"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard
              label="Petrol Allowance"
              value={formatINR(totalPetrol)}
              subtitle={`${bikeDays.length} bike attendance day(s)`}
              icon={Fuel}
              tone="emerald"
            />
            <StatCard
              label="Uniform Fines"
              value={formatINR(totalFines)}
              subtitle={`${fines.length} fine record(s)`}
              icon={ShieldAlert}
              tone="rose"
            />
            <StatCard
              label="Approved Extra Expenses"
              value={formatINR(totalApprovedExpenses)}
              subtitle={`${expenses.length} total claim(s)`}
              icon={Receipt}
              tone="purple"
            />
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Bike className="h-4 w-4 text-violet-500" />
                Date-Wise Bike Usage ({bikeDays.length})
              </CardTitle>
              <CardDescription>
                Dates when the employee marked &quot;Bike Brought Today&quot; during attendance.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {bikeDays.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No bike usage recorded yet.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {bikeDays.map((b) => (
                    <Badge key={b.id} variant="info">
                      {b.attendance_date} ({b.duty_slot})
                    </Badge>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Complete Attendance &amp; Check-In/Out History
              </CardTitle>
            </CardHeader>
            <CardContent>
              <DataTable
                columns={attendanceColumns}
                data={attendance}
                keyExtractor={(r) => r.id}
                emptyMessage="No attendance records found."
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <CalendarClock className="h-4 w-4 text-violet-500" />
                Booking &amp; Duty History ({bookings.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {bookings.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No bookings assigned yet.
                </p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {bookings.map((b) => (
                    <div
                      key={b.id}
                      className="rounded-xl border border-border bg-surface-elevated/60 p-3.5 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-semibold text-foreground">
                          {b.booking?.event_title ?? "Event"}
                        </p>
                        <Badge variant="default">
                          {b.booking?.status ?? "Assigned"}
                        </Badge>
                      </div>
                      <p className="mt-1 text-muted-foreground">
                        {b.booking?.event_date} &bull;{" "}
                        {b.booking?.start_time?.slice(0, 5)}–
                        {b.booking?.end_time?.slice(0, 5)}
                      </p>
                      <p className="mt-0.5 text-muted-foreground">
                        {b.booking?.venue}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
