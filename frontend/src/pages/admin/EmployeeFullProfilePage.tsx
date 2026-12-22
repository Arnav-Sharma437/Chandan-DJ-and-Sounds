import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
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
import { apiRequest } from "@/lib/api";
import { calculateCentralizedSalary } from "@/lib/salary/calculateSalary";
import { formatGpsLocation } from "@/lib/location/gps";
import { formatINR } from "@/lib/format";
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
import type { DbEmployee } from "@/types/employee";
import type { DbAttendanceRecord } from "@/types/attendance";
import type { DbAdvancePayment, DbEmployeeExpense, DbSalaryPayment } from "@/types/finance";
import type { DbLeaveRequest, DbMonthlyLeaveBalance, DbPetrolAllowance, DbUniformFine } from "@/types/operations";

interface FullProfileResponse {
  employee: DbEmployee;
  attendance: DbAttendanceRecord[];
  leave_balances: DbMonthlyLeaveBalance[];
  leave_requests: DbLeaveRequest[];
  advances: DbAdvancePayment[];
  fines: DbUniformFine[];
  petrol: DbPetrolAllowance[];
  expenses: DbEmployeeExpense[];
  salaries: DbSalaryPayment[];
  bookings: Array<{
    id: string;
    booking: {
      id: string;
      event_title: string;
      event_date: string;
      start_time: string;
      end_time: string;
      venue: string;
      status: string;
    } | null;
  }>;
}

export function EmployeeFullProfilePage() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<FullProfileResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      setData(await apiRequest<FullProfileResponse>(`/api/admin/employees/${id}`));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load profile.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading || !data) {
    return (
      <div className="space-y-4">
        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-sm text-rose-300">
            <AlertCircle className="h-4 w-4" />
            <span>{error}</span>
          </div>
        )}
        <div className="py-16 text-center text-sm text-muted-foreground">
          Loading complete employee profile...
        </div>
      </div>
    );
  }

  const { employee, attendance, leave_balances, leave_requests, advances, fines, petrol, expenses, salaries, bookings } = data;

  const presentCount = attendance.filter((a) => a.status === "Present").length;
  const halfDayCount = attendance.filter((a) => a.status === "Half Day").length;
  const absentCount = attendance.filter((a) => a.status === "Absent").length;
  const operationalDays = attendance.filter((a) => a.status !== "Absent" && a.work_mode === "Operational").length;
  const nonOperationalDays = attendance.filter((a) => a.status !== "Absent" && a.work_mode === "Non-Operational").length;
  const bikeDays = attendance.filter((a) => a.bike_brought);

  const petrolDates = new Set(petrol.map((p) => p.allowance_date));
  const extraBikePetrol = attendance.filter((a) => a.bike_brought && a.status !== "Absent" && !petrolDates.has(a.attendance_date)).length * 40;
  const totalPetrol = petrol.filter((p) => p.is_qualifying_day && p.brought_bike).reduce((s, p) => s + Number(p.amount), 0) + extraBikePetrol;
  const totalFines = fines.filter((f) => f.status !== "Waived").reduce((s, f) => s + Number(f.amount), 0);
  const totalExpenses = expenses.filter((e) => e.status === "Approved").reduce((s, e) => s + Number(e.amount), 0);
  const totalAdvanceOutstanding = advances
    .filter((a) => a.status === "Approved" || a.status === "Partially Recovered")
    .reduce((s, a) => s + Math.max(0, Number(a.approved_amount ?? a.requested_amount) - Number(a.recovered_amount)), 0);
  const totalAdvanceRecovered = advances.reduce((s, a) => s + Number(a.recovered_amount), 0);
  const totalSalaryPaid = salaries.reduce((s, r) => s + Number(r.paid_amount), 0);
  const totalSalaryPending = salaries.reduce((s, r) => s + Number(r.pending_amount), 0);

  const latestBal = leave_balances[0];
  const paidLeaveRemaining = latestBal ? Math.max(0, latestBal.allocated_paid_leaves - latestBal.used_paid_leaves) : 3;
  const casualDays = leave_requests.filter((l) => l.status === "Approved" && !l.is_paid_leave).reduce((s, l) => s + Number(l.days_count), 0);

  const currentMonth = new Date().toISOString().slice(0, 7);
  const monthAtt = attendance.filter((a) => a.attendance_date.startsWith(currentMonth));
  const monthLoggedDays = monthAtt.filter((a) => a.status !== "Absent").length;
  const monthPaid = salaries.filter((s) => s.salary_month.startsWith(currentMonth)).reduce((s, r) => s + Number(r.paid_amount), 0);
  const monthNight = salaries.filter((s) => s.salary_month.startsWith(currentMonth)).reduce((s, r) => s + Number(r.night_duty_payment), 0);
  const monthExtraBike = monthAtt.filter((a) => a.bike_brought && a.status !== "Absent" && !petrolDates.has(a.attendance_date)).length * 40;
  const monthPetrol = petrol.filter((p) => p.allowance_date.startsWith(currentMonth) && p.is_qualifying_day && p.brought_bike).reduce((s, p) => s + Number(p.amount), 0) + monthExtraBike;
  const monthFines = fines.filter((f) => f.fine_date.startsWith(currentMonth) && f.status !== "Waived").reduce((s, f) => s + Number(f.amount), 0);
  const monthExpenses = expenses.filter((e) => e.expense_date.startsWith(currentMonth) && e.status === "Approved").reduce((s, e) => s + Number(e.amount), 0);

  const liveMonthSalary = calculateCentralizedSalary({
    employeeType: employee.employee_type,
    monthlySalary: Number(employee.monthly_salary ?? 0),
    dailyWage: Number(employee.daily_wage ?? 0),
    nonOperationalDailyWage: Number(employee.non_operational_daily_wage ?? employee.daily_wage ?? 0),
    attendance: monthAtt,
    nightDutyPayment: monthNight,
    petrolAllowance: monthPetrol,
    approvedExpenses: monthExpenses,
    advanceDeduction: totalAdvanceOutstanding,
    fineDeduction: monthFines,
    paidAmount: monthPaid,
  });

  const attColumns: Column<DbAttendanceRecord>[] = [
    {
      key: "date",
      header: "Date & Duty",
      render: (r) => (
        <div>
          <p className="font-mono text-xs text-white">{r.attendance_date}</p>
          <p className="text-[11px] text-muted-foreground">{r.duty_slot} · {r.work_mode}</p>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (r) => (
        <div className="flex flex-wrap gap-1">
          <Badge variant={r.status === "Present" ? "success" : r.status === "Half Day" ? "warning" : "danger"}>{r.status}</Badge>
          {r.bike_brought && <Badge variant="info"><Bike className="h-3 w-3" /> Bike</Badge>}
        </div>
      ),
    },
    {
      key: "gps",
      header: "Check-In / Out & GPS",
      render: (r) => (
        <div className="text-xs text-muted-foreground space-y-0.5">
          <p className="flex items-center gap-1">
            <MapPin className="h-3 w-3 text-amber-400" />
            In: {formatGpsLocation(r.check_in_lat, r.check_in_lng, r.check_in_location_status)}
          </p>
          {r.check_out_time && (
            <p className="flex items-center gap-1">
              <MapPin className="h-3 w-3 text-emerald-400" />
              Out: {formatGpsLocation(r.check_out_lat, r.check_out_lng, r.check_out_location_status)}
            </p>
          )}
        </div>
      ),
    },
    {
      key: "earning",
      header: "Earning",
      align: "right",
      render: (r) => <span className="font-semibold text-emerald-400">{formatINR(Number(r.daily_earning ?? 0))}</span>,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={employee.full_name}
        description="Complete 360° staff profile: attendance, pay config, leaves, advances, fines, petrol, expenses, and bookings."
        actions={
          <>
            <Link to="/employees">
              <Button variant="secondary" size="sm"><ArrowLeft className="h-4 w-4" /> Back</Button>
            </Link>
            <Button variant="secondary" size="sm" onClick={() => void load()}>
              <RefreshCw className="h-4 w-4" /> Refresh
            </Button>
          </>
        }
      />

      <Card>
        <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            {employee.photo_url ? (
              <img src={employee.photo_url} alt={employee.full_name} className="h-16 w-16 rounded-2xl object-cover ring-2 ring-amber-400/50" />
            ) : (
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-500/20 text-lg font-bold text-amber-300">
                {employee.full_name.slice(0, 2).toUpperCase()}
              </div>
            )}
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-bold text-white">{employee.full_name}</h2>
                <Badge variant={employee.status === "Active" ? "success" : "danger"}>{employee.status}</Badge>
                <Badge variant="purple">{employee.employee_type}</Badge>
              </div>
              <p className="flex items-center gap-1 text-xs text-muted-foreground">
                <Phone className="h-3.5 w-3.5" /> {employee.phone} &bull; Joined {employee.joining_date}
              </p>
              <p className="text-xs text-muted-foreground">{employee.address}</p>
            </div>
          </div>
          <div className="rounded-xl border border-border bg-surface-elevated p-3.5 text-right text-xs">
            <p className="text-muted-foreground">Pay Configuration</p>
            {employee.employee_type === "Salary" ? (
              <p className="text-base font-bold text-white">{formatINR(Number(employee.monthly_salary ?? 0))} / mo</p>
            ) : (
              <>
                <p className="font-bold text-white">Op: {formatINR(Number(employee.daily_wage ?? 0))}/day</p>
                <p className="text-muted-foreground">Non-Op: {formatINR(Number(employee.non_operational_daily_wage ?? employee.daily_wage ?? 0))}/day</p>
              </>
            )}
          </div>
        </CardContent>
      </Card>

      <Card className="border-amber-500/45">
        <CardHeader>
          <CardTitle className="text-base">Auto-Calculated Current Month Summary ({currentMonth})</CardTitle>
          <CardDescription>Calculated from logins, daily earnings, petrol, approved expenses, advances, and fines.</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <div className="rounded-xl border border-amber-500/25 bg-surface-elevated p-3">
            <p className="text-[11px] text-muted-foreground">Days Logged In</p>
            <p className="text-base font-bold text-white">{monthLoggedDays} days</p>
          </div>
          <div className="rounded-xl border border-amber-500/25 bg-surface-elevated p-3">
            <p className="text-[11px] text-muted-foreground">Base / Daily Earned</p>
            <p className="text-base font-bold text-emerald-400">{formatINR(liveMonthSalary.baseEarnings)}</p>
          </div>
          <div className="rounded-xl border border-amber-500/25 bg-surface-elevated p-3">
            <p className="text-[11px] text-muted-foreground">Petrol + Expenses</p>
            <p className="text-base font-bold text-emerald-400">+{formatINR(liveMonthSalary.petrolAllowance + liveMonthSalary.approvedExpenses)}</p>
          </div>
          <div className="rounded-xl border border-amber-500/25 bg-surface-elevated p-3">
            <p className="text-[11px] text-muted-foreground">Adv + Fine Due</p>
            <p className="text-base font-bold text-rose-400">-{formatINR(liveMonthSalary.totalDeductions)}</p>
          </div>
          <div className="rounded-xl border border-amber-500/25 bg-surface-elevated p-3">
            <p className="text-[11px] text-muted-foreground">Paid This Month</p>
            <p className="text-base font-bold text-white">{formatINR(liveMonthSalary.paidAmount)}</p>
          </div>
          <div className="rounded-xl border border-rose-500/45 bg-rose-500/10 p-3">
            <p className="text-[11px] text-rose-300">Auto Pending Salary</p>
            <p className="text-base font-bold text-white">{formatINR(liveMonthSalary.remainingBalance)}</p>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Present / Half / Absent" value={`${presentCount} / ${halfDayCount} / ${absentCount}`} subtitle={`Op: ${operationalDays} · Non-Op: ${nonOperationalDays}`} icon={UserCheck} tone="emerald" />
        <StatCard label="Leave Balances" value={`${paidLeaveRemaining} Paid Left`} subtitle={`Casual Taken: ${casualDays} days`} icon={CalendarCheck} tone="amber" />
        <StatCard label="Salary Paid / Pending" value={formatINR(totalSalaryPaid)} subtitle={`Pending: ${formatINR(totalSalaryPending)}`} icon={IndianRupee} tone="purple" />
        <StatCard label="Advance Due / Recovered" value={formatINR(totalAdvanceOutstanding)} subtitle={`Recovered: ${formatINR(totalAdvanceRecovered)}`} icon={HandCoins} tone="rose" />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Petrol Allowance" value={formatINR(totalPetrol)} subtitle={`${bikeDays.length} bike attendance day(s)`} icon={Fuel} tone="emerald" />
        <StatCard label="Uniform Fines" value={formatINR(totalFines)} icon={ShieldAlert} tone="rose" />
        <StatCard label="Approved Expenses" value={formatINR(totalExpenses)} icon={Receipt} tone="purple" />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Bike className="h-4 w-4 text-amber-400" /> Date-Wise Bike Usage ({bikeDays.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {bikeDays.length === 0 ? (
            <p className="text-xs text-muted-foreground">No bike usage recorded.</p>
          ) : (
            bikeDays.map((b) => <Badge key={b.id} variant="info">{b.attendance_date} ({b.duty_slot})</Badge>)
          )}
        </CardContent>
      </Card>

      <DataTable columns={attColumns} data={attendance} keyExtractor={(r) => r.id} emptyMessage="No attendance records." />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <CalendarClock className="h-4 w-4 text-amber-400" /> Booking &amp; Duty History ({bookings.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          {bookings.length === 0 ? (
            <p className="text-xs text-muted-foreground">No bookings assigned yet.</p>
          ) : (
            bookings.map((b) => (
              <div key={b.id} className="rounded-xl border border-border bg-surface-elevated p-3 text-xs">
                <p className="font-semibold text-white">{b.booking?.event_title ?? "Event"}</p>
                <p className="text-muted-foreground">{b.booking?.event_date} &bull; {b.booking?.venue}</p>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
