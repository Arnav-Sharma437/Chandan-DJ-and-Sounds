import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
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
  Wallet,
} from "lucide-react";
import { apiRequest, assetUrl } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { calculateCentralizedSalary } from "@/lib/salary/calculateSalary";
import { formatINR } from "@/lib/format";
import type { EmployeeSafeAssignedBooking } from "@/types/booking";
import type { DbAttendanceRecord } from "@/types/attendance";
import type { DbAdvancePayment, DbEmployeeExpense, DbSalaryPayment } from "@/types/finance";
import type { DbLeaveRequest, DbPetrolAllowance, DbUniformFine } from "@/types/operations";

export function EmployeeDashboardPage() {
  const { employee } = useAuth();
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
    { label: "Chutti Mango", href: "/employee/leaves", icon: CalendarPlus, badge: pendingLeaves > 0 ? `${pendingLeaves}` : undefined },
    { label: "Team Kaam", href: "/employee/tasks", icon: ClipboardCheck, badge: openTasks > 0 ? `${openTasks}` : undefined },
    { label: "Meri Bookings", href: "/employee/bookings", icon: Calendar, badge: bookings.filter((b) => b.event_date >= today).length || undefined },
    { label: "Rules", href: "/employee/rules", icon: ScrollText },
    { label: "Meri Profile", href: "/employee/profile", icon: User, badge: !employee.photo_url ? "Photo Lagao" : undefined },
  ];

  return (
    <div className="mx-auto max-w-xl space-y-3.5">
      {/* Top logo + glowing gold swoosh banner */}
      <div className="relative overflow-hidden rounded-3xl border border-yellow-400/35 bg-gradient-to-b from-[#0b1320] via-[#070b12] to-black px-4 pt-3 pb-4">
        <div className="flex items-center justify-center">
          <img
            src={assetUrl("chandan-logo.jpg")}
            alt="Chandan DJ & Sounds"
            className="h-16 w-auto object-contain sm:h-20"
          />
        </div>
        <div className="dj-gold-line mt-2 w-full rounded-full" />

        {/* Welcome avatar row */}
        <div className="mt-3.5 flex items-center gap-3.5">
          {employee.photo_url ? (
            <img
              src={employee.photo_url}
              alt={employee.full_name}
              className="h-14 w-14 shrink-0 rounded-full object-cover ring-2 ring-yellow-400"
            />
          ) : (
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2 border-yellow-400/75 bg-zinc-200 text-lg font-extrabold text-zinc-800">
              {employee.full_name.slice(0, 2).toUpperCase()}
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <h1 className="truncate text-xl font-extrabold text-white">
              Namaste, {employee.full_name.split(" ")[0]}
            </h1>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-0.5 text-xs font-extrabold ${
                employee.status === "Active"
                  ? "bg-emerald-500 text-zinc-950 shadow-[0_0_12px_rgba(16,185,129,0.5)]"
                  : "bg-rose-600 text-white"
              }`}
            >
              <span className="h-2 w-2 rounded-full bg-white" />
              {employee.status}
            </span>
          </div>
        </div>
      </div>

      {/* Monthly Working Days pill bar */}
      <div className="dj-pill grid grid-cols-3 items-center gap-2 rounded-2xl px-3.5 py-3.5">
        <div className="flex items-center gap-2.5">
          <Calendar className="h-8 w-8 stroke-[2.3] text-yellow-400 shrink-0 drop-shadow-[0_0_8px_rgba(250,204,21,0.45)]" />
          <span className="text-xs font-extrabold leading-tight text-white">
            Kaam ke Din
          </span>
        </div>
        <div className="border-x border-yellow-400/35 px-2 text-center">
          <p className="text-lg font-extrabold text-yellow-300">
            {workingDays} <span className="text-white">/ 26</span>
          </p>
          <p className="text-[11px] font-semibold text-zinc-300">Total</p>
        </div>
        <div className="flex items-center justify-around text-center">
          <div>
            <p className="flex items-center justify-center gap-0.5 text-[11px] font-semibold text-yellow-300">
              <Sun className="h-3.5 w-3.5 stroke-[2.4]" /> Din
            </p>
            <p className="text-lg font-extrabold text-white">{dayShifts}</p>
          </div>
          <div>
            <p className="flex items-center justify-center gap-0.5 text-[11px] font-semibold text-yellow-300">
              <Moon className="h-3.5 w-3.5 stroke-[2.4]" /> Raat
            </p>
            <p className="text-lg font-extrabold text-white">{nightShifts}</p>
          </div>
        </div>
      </div>

      {/* Day & Night Shift pills */}
      <div className="grid grid-cols-2 gap-3">
        <Link to="/employee/attendance" className="dj-pill flex items-center gap-3.5 rounded-full px-4 py-3">
          <Sun className="h-8 w-8 stroke-[2.3] text-yellow-400 shrink-0 drop-shadow-[0_0_8px_rgba(250,204,21,0.5)]" />
          <div className="border-l border-yellow-400/35 pl-3">
            <p className="text-xs font-semibold text-zinc-200">Din Shift</p>
            <p className="text-2xl font-extrabold leading-tight text-white">{dayShifts}</p>
          </div>
        </Link>
        <Link to="/employee/attendance" className="dj-pill flex items-center gap-3.5 rounded-full px-4 py-3">
          <Moon className="h-8 w-8 stroke-[2.3] text-yellow-400 shrink-0 drop-shadow-[0_0_8px_rgba(250,204,21,0.5)]" />
          <div className="border-l border-yellow-400/35 pl-3">
            <p className="text-xs font-semibold text-zinc-200">Raat Shift</p>
            <p className="text-2xl font-extrabold leading-tight text-white">{nightShifts}</p>
          </div>
        </Link>
      </div>

      {/* 5 glossy gold money boxes */}
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
        <Link to="/employee/salary" className="dj-card-green flex flex-col items-center justify-center rounded-2xl px-1.5 py-3 text-center">
          <Wallet className="h-7 w-7 stroke-[2.3] text-yellow-400 drop-shadow-[0_0_6px_rgba(250,204,21,0.45)]" />
          <span className="mt-1 text-[11px] font-bold text-zinc-200">Salary</span>
          <span className="text-xs font-extrabold text-white">{formatINR(monthSalary ? monthSalary.final_salary : liveCalc.finalSalary)}</span>
        </Link>
        <Link to="/employee/advances" className="dj-card flex flex-col items-center justify-center rounded-2xl px-1.5 py-3 text-center">
          <HandCoins className="h-7 w-7 stroke-[2.3] text-yellow-400" />
          <span className="mt-1 text-[11px] font-bold text-zinc-200">Advance</span>
          <span className="text-xs font-extrabold text-white">{formatINR(pendingAdvance)}</span>
        </Link>
        <Link to="/employee/petrol" className="dj-card flex flex-col items-center justify-center rounded-2xl px-1.5 py-3 text-center">
          <Fuel className="h-7 w-7 stroke-[2.3] text-yellow-400" />
          <span className="mt-1 text-[11px] font-bold text-zinc-200">Petrol</span>
          <span className="text-xs font-extrabold text-white">{formatINR(petrolTotal)}</span>
        </Link>
        <Link to="/employee/expenses" className="dj-card-green flex flex-col items-center justify-center rounded-2xl px-1.5 py-3 text-center">
          <Receipt className="h-7 w-7 stroke-[2.3] text-emerald-400" />
          <span className="mt-1 text-[11px] font-bold text-zinc-200">Kharcha</span>
          <span className="text-xs font-extrabold text-white">{formatINR(expensesTotal)}</span>
        </Link>
        <Link to="/employee/fines" className="dj-card-red flex flex-col items-center justify-center rounded-2xl px-1.5 py-3 text-center">
          <AlertTriangle className="h-7 w-7 stroke-[2.3] text-rose-400" />
          <span className="mt-1 text-[11px] font-bold text-zinc-200">Fine</span>
          <span className="text-xs font-extrabold text-white">{formatINR(finesTotal)}</span>
        </Link>
      </div>

      {/* Giant Metallic Yellow-Gold CTA pill */}
      <Link
        to="/employee/attendance"
        className="dj-gold-btn flex items-center justify-between rounded-full px-5 py-3.5"
      >
        <div className="flex items-center gap-3.5">
          <CalendarCheck2 className="h-7 w-7 stroke-[2.4] text-zinc-950" />
          <span className="border-l-2 border-zinc-950/35 pl-3.5 text-base font-extrabold tracking-tight text-zinc-950">
            Haaziri Lagao
          </span>
        </div>
        <ChevronRight className="h-6 w-6 stroke-[3] text-zinc-950" />
      </Link>

      {/* Glossy pill menu rows */}
      <div className="space-y-2.5">
        {menuRows.map((row) => {
          const Icon = row.icon;
          return (
            <Link
              key={row.href}
              to={row.href}
              className="dj-pill flex items-center justify-between rounded-full px-5 py-3"
            >
              <div className="flex items-center gap-3.5">
                <Icon className="h-7 w-7 stroke-[2.3] text-yellow-400 drop-shadow-[0_0_8px_rgba(250,204,21,0.4)]" />
                <span className="border-l border-yellow-400/40 pl-3.5 text-sm font-extrabold text-white sm:text-base">
                  {row.label}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {row.badge !== undefined && (
                  <span className="rounded-full bg-yellow-400 px-2.5 py-0.5 text-xs font-extrabold text-zinc-950">
                    {row.badge}
                  </span>
                )}
                <ChevronRight className="h-5 w-5 stroke-[2.8] text-yellow-400" />
              </div>
            </Link>
          );
        })}
      </div>

      {/* Quick Salary Link pill for clarity */}
      <div className="dj-gold-line w-full rounded-full opacity-70" />
      <Link
        to="/employee/salary"
        className="dj-pill flex items-center justify-between rounded-full px-5 py-3"
      >
        <div className="flex items-center gap-3.5">
          <IndianRupee className="h-7 w-7 stroke-[2.3] text-emerald-400" />
          <span className="border-l border-yellow-400/40 pl-3.5 text-sm font-extrabold text-white">
            Meri Salary Dekho
          </span>
        </div>
        <ChevronRight className="h-5 w-5 stroke-[2.8] text-yellow-400" />
      </Link>
    </div>
  );
}
