import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  Bell,
  Calendar,
  CalendarCheck2,
  CalendarPlus,
  ChevronRight,
  ClipboardCheck,
  Fuel,
  HandCoins,
  IndianRupee,
  Moon,
  Receipt,
  ScrollText,
  Sun,
  User,
} from "lucide-react";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { calculateCentralizedSalary } from "@/lib/salary/calculateSalary";
import { formatINR } from "@/lib/format";
import type { EmployeeSafeAssignedBooking } from "@/types/booking";
import type { DbAttendanceRecord } from "@/types/attendance";
import type { DbAdvancePayment, DbEmployeeExpense, DbSalaryPayment } from "@/types/finance";
import type { DbLeaveRequest, DbPetrolAllowance, DbUniformFine } from "@/types/operations";

export function EmployeeDashboardPage() {
  const { employee, unreadNotificationCount } = useAuth();
  const today = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const currentMonth = useMemo(() => today.slice(0, 7), [today]);

  const [attendance, setAttendance] = useState<DbAttendanceRecord[]>([]);
  const [bookings, setBookings] = useState<EmployeeSafeAssignedBooking[]>([]);
  const [salaries, setSalaries] = useState<DbSalaryPayment[]>([]);
  const [advances, setAdvances] = useState<DbAdvancePayment[]>([]);
  const [petrol, setPetrol] = useState<DbPetrolAllowance[]>([]);
  const [expenses, setExpenses] = useState<DbEmployeeExpense[]>([]);
  const [fines, setFines] = useState<DbUniformFine[]>([]);
  const [pendingLeaves, setPendingLeaves] = useState(0);
  const [openTasks, setOpenTasks] = useState(0);

  useEffect(() => {
    if (!employee) return;
    Promise.all([
      apiRequest<{ records: DbAttendanceRecord[] }>(`/api/attendance?month=${currentMonth}`),
      apiRequest<{ bookings: EmployeeSafeAssignedBooking[] }>("/api/employee/bookings"),
      apiRequest<{ salaries: DbSalaryPayment[] }>("/api/salaries"),
      apiRequest<{ advances: DbAdvancePayment[] }>("/api/advances"),
      apiRequest<{ records: DbPetrolAllowance[] }>("/api/petrol"),
      apiRequest<{ expenses: DbEmployeeExpense[] }>("/api/expenses"),
      apiRequest<{ fines: DbUniformFine[] }>("/api/fines"),
      apiRequest<{ leaves: DbLeaveRequest[] }>("/api/leaves"),
      apiRequest<{ tasks: Array<{ status: string }> }>("/api/tasks"),
    ])
      .then(([att, bk, sal, adv, pet, exp, fine, lv, tsk]) => {
        setAttendance(att.records);
        setBookings(bk.bookings);
        setSalaries(sal.salaries);
        setAdvances(adv.advances);
        setPetrol(pet.records);
        setExpenses(exp.expenses);
        setFines(fine.fines);
        setPendingLeaves(lv.leaves.filter((l) => l.status === "Pending").length);
        setOpenTasks(tsk.tasks.filter((t) => t.status !== "Completed").length);
      })
      .catch(() => {});
  }, [employee, currentMonth]);

  if (!employee) return null;

  const workingDays = attendance.reduce((s, a) => s + (a.status === "Present" ? 1 : a.status === "Half Day" ? 0.5 : 0), 0);
  const dayShifts = attendance.filter((a) => a.status !== "Absent" && (a.duty_slot === "Day" || a.duty_slot === "Day + Night")).length;
  const nightShifts = attendance.filter((a) => a.status !== "Absent" && (a.duty_slot === "Night" || a.duty_slot === "Day + Night")).length;

  const petrolDates = new Set(petrol.map((p) => p.allowance_date));
  const extraBikePetrol = attendance.filter((a) => a.bike_brought && a.status !== "Absent" && !petrolDates.has(a.attendance_date)).length * 40;
  const petrolTotal = petrol.filter((p) => p.allowance_date.startsWith(currentMonth) && p.is_qualifying_day && p.brought_bike).reduce((s, p) => s + Number(p.amount), 0) + extraBikePetrol;
  const expensesTotal = expenses.filter((e) => e.expense_date.startsWith(currentMonth) && e.status === "Approved").reduce((s, e) => s + Number(e.amount), 0);
  const finesTotal = fines.filter((f) => f.fine_date.startsWith(currentMonth) && f.status !== "Waived").reduce((s, f) => s + Number(f.amount), 0);
  const pendingAdvance = advances
    .filter((a) => a.status === "Approved" || a.status === "Partially Recovered")
    .reduce((s, a) => s + Math.max(0, Number(a.approved_amount ?? a.requested_amount) - Number(a.recovered_amount)), 0);

  const monthSalary = salaries.find((s) => s.salary_month.startsWith(currentMonth));
  const liveCalc = calculateCentralizedSalary({
    employeeType: employee.employee_type,
    monthlySalary: Number(employee.monthly_salary ?? 0),
    dailyWage: Number(employee.daily_wage ?? 0),
    nonOperationalDailyWage: Number(employee.non_operational_daily_wage ?? employee.daily_wage ?? 0),
    attendance,
    nightDutyPayment: 0,
    petrolAllowance: petrolTotal,
    approvedExpenses: expensesTotal,
    advanceDeduction: pendingAdvance,
    fineDeduction: finesTotal,
    paidAmount: 0,
  });

  const menuRows = [
    { label: "Leave Request", href: "/employee/leaves", icon: CalendarPlus, badge: pendingLeaves > 0 ? `${pendingLeaves} Pending` : undefined },
    { label: "Team Tasks", href: "/employee/tasks", icon: ClipboardCheck, badge: openTasks > 0 ? `${openTasks} Open` : undefined },
    { label: "Today & Upcoming Bookings", href: "/employee/bookings", icon: Calendar, badge: bookings.filter((b) => b.event_date >= today).length || undefined },
    { label: "Notifications", href: "/employee/notifications", icon: Bell, badge: unreadNotificationCount > 0 ? `${unreadNotificationCount} New` : undefined },
    { label: "Rules and Regulations", href: "/employee/rules", icon: ScrollText },
    { label: "My Profile", href: "/employee/profile", icon: User, badge: !employee.photo_url ? "Upload Photo" : undefined },
  ];

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-amber-500/35 bg-surface/95 p-4">
        <div className="flex items-center gap-3.5 min-w-0">
          {employee.photo_url ? (
            <img src={employee.photo_url} alt={employee.full_name} className="h-14 w-14 shrink-0 rounded-full object-cover ring-2 ring-amber-400/60" />
          ) : (
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-amber-500/40 bg-surface-elevated text-lg font-bold text-amber-300">
              {employee.full_name.slice(0, 2).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-lg font-bold text-white">Welcome, {employee.full_name.split(" ")[0]}</h1>
              <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${employee.status === "Active" ? "bg-emerald-500 text-zinc-950" : "bg-rose-600 text-white"}`}>
                {employee.status}
              </span>
            </div>
            <p className="text-xs text-muted-foreground">Employee Dashboard &bull; {employee.employee_type}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-3 items-center gap-2 rounded-2xl border border-amber-500/40 bg-surface/95 px-4 py-3.5">
        <div className="flex items-center gap-2">
          <Calendar className="h-5 w-5 text-amber-400 shrink-0" />
          <span className="text-xs font-medium text-white">Monthly Working Days</span>
        </div>
        <div className="text-center border-x border-amber-500/20 px-2">
          <p className="text-base font-bold text-amber-300">{workingDays} / 26</p>
          <p className="text-[11px] text-muted-foreground">Total Days</p>
        </div>
        <div className="flex items-center justify-around text-center">
          <div>
            <p className="text-[11px] text-amber-300">Day</p>
            <p className="text-base font-bold text-white">{dayShifts}</p>
          </div>
          <div>
            <p className="text-[11px] text-amber-300">Night</p>
            <p className="text-base font-bold text-white">{nightShifts}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Link to="/employee/attendance" className="flex items-center gap-3 rounded-2xl border border-amber-500/40 bg-surface/95 p-3.5">
          <Sun className="h-6 w-6 text-amber-400" />
          <div><p className="text-xs text-muted-foreground">Day Shift</p><p className="text-xl font-bold text-white">{dayShifts}</p></div>
        </Link>
        <Link to="/employee/attendance" className="flex items-center gap-3 rounded-2xl border border-amber-500/40 bg-surface/95 p-3.5">
          <Moon className="h-6 w-6 text-amber-400" />
          <div><p className="text-xs text-muted-foreground">Night Shift</p><p className="text-xl font-bold text-white">{nightShifts}</p></div>
        </Link>
      </div>

      <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
        <Link to="/employee/salary" className="flex flex-col items-center rounded-xl border border-emerald-500/45 bg-surface/95 p-2.5 text-center">
          <IndianRupee className="h-5 w-5 text-emerald-400" />
          <span className="mt-1 text-[11px] text-muted-foreground">Salary</span>
          <span className="text-xs font-bold text-white">{formatINR(monthSalary ? monthSalary.final_salary : liveCalc.finalSalary)}</span>
        </Link>
        <Link to="/employee/advances" className="flex flex-col items-center rounded-xl border border-amber-500/40 bg-surface/95 p-2.5 text-center">
          <HandCoins className="h-5 w-5 text-amber-400" />
          <span className="mt-1 text-[11px] text-muted-foreground">Advance</span>
          <span className="text-xs font-bold text-white">{formatINR(pendingAdvance)}</span>
        </Link>
        <Link to="/employee/petrol" className="flex flex-col items-center rounded-xl border border-amber-500/40 bg-surface/95 p-2.5 text-center">
          <Fuel className="h-5 w-5 text-amber-400" />
          <span className="mt-1 text-[11px] text-muted-foreground">Petrol</span>
          <span className="text-xs font-bold text-white">{formatINR(petrolTotal)}</span>
        </Link>
        <Link to="/employee/expenses" className="flex flex-col items-center rounded-xl border border-emerald-500/40 bg-surface/95 p-2.5 text-center">
          <Receipt className="h-5 w-5 text-emerald-400" />
          <span className="mt-1 text-[11px] text-muted-foreground">Expenses</span>
          <span className="text-xs font-bold text-white">{formatINR(expensesTotal)}</span>
        </Link>
        <Link to="/employee/fines" className="flex flex-col items-center rounded-xl border border-rose-500/45 bg-surface/95 p-2.5 text-center">
          <AlertTriangle className="h-5 w-5 text-rose-400" />
          <span className="mt-1 text-[11px] text-muted-foreground">Fine</span>
          <span className="text-xs font-bold text-white">{formatINR(finesTotal)}</span>
        </Link>
      </div>

      <Link to="/employee/attendance" className="flex items-center justify-between rounded-2xl bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 px-4 py-3.5 text-zinc-950 font-bold shadow-lg">
        <div className="flex items-center gap-3">
          <CalendarCheck2 className="h-6 w-6" />
          <span className="border-l border-zinc-950/30 pl-3 text-base">Mark Attendance</span>
        </div>
        <ChevronRight className="h-5 w-5" />
      </Link>

      <div className="space-y-2.5">
        {menuRows.map((row) => {
          const Icon = row.icon;
          return (
            <Link key={row.href} to={row.href} className="flex items-center justify-between rounded-2xl border border-amber-500/40 bg-surface/95 px-4 py-3 hover:border-amber-400">
              <div className="flex items-center gap-3">
                <Icon className="h-5 w-5 text-amber-400" />
                <span className="border-l border-amber-500/25 pl-3 text-sm font-semibold text-white">{row.label}</span>
              </div>
              <div className="flex items-center gap-2">
                {row.badge !== undefined && (
                  <span className="rounded-full border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-300">
                    {row.badge}
                  </span>
                )}
                <ChevronRight className="h-4 w-4 text-amber-400" />
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
