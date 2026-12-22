"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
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
import { createClient } from "@/lib/supabase/client";
import { useEmployeePortal } from "@/components/layout/EmployeeShell";
import { fetchMyAssignedBookings } from "@/lib/supabase/bookings";
import { calculateCentralizedSalary } from "@/lib/salary/calculateSalary";
import { formatINR } from "@/lib/format";
import type { EmployeeSafeAssignedBooking } from "@/types/booking";
import type { DbAttendanceRecord } from "@/types/attendance";
import type { DbAdvancePayment, DbSalaryPayment } from "@/types/finance";

function EmployeeDashboardHomeContent() {
  const { context } = useEmployeePortal();
  const employee = context?.employee;

  const today = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const monthStart = useMemo(() => `${today.slice(0, 7)}-01`, [today]);

  const [loading, setLoading] = useState(true);
  const [attendance, setAttendance] = useState<DbAttendanceRecord[]>([]);
  const [bookings, setBookings] = useState<EmployeeSafeAssignedBooking[]>([]);
  const [salary, setSalary] = useState<DbSalaryPayment | null>(null);
  const [advances, setAdvances] = useState<DbAdvancePayment[]>([]);
  const [petrolTotal, setPetrolTotal] = useState(0);
  const [expensesTotal, setExpensesTotal] = useState(0);
  const [finesTotal, setFinesTotal] = useState(0);
  const [tasksCount, setTasksCount] = useState(0);
  const [pendingLeavesCount, setPendingLeavesCount] = useState(0);

  useEffect(() => {
    if (!employee) return;
    let cancelled = false;

    const loadAll = async () => {
      const supabase = createClient();
      const [
        attRes,
        bookingList,
        salaryRes,
        advRes,
        petRes,
        expRes,
        fineRes,
        leaveRes,
        taskRes,
      ] = await Promise.all([
        supabase
          .from("attendance_records")
          .select(
            "id, attendance_date, duty_slot, status, work_mode, daily_earning, bike_brought"
          )
          .eq("employee_id", employee.id)
          .gte("attendance_date", monthStart)
          .order("attendance_date", { ascending: false }),
        fetchMyAssignedBookings().catch(() => []),
        supabase
          .from("salary_payments")
          .select("*")
          .eq("employee_id", employee.id)
          .eq("salary_month", monthStart)
          .maybeSingle(),
        supabase
          .from("advance_payments")
          .select("id, approved_amount, requested_amount, recovered_amount, status")
          .eq("employee_id", employee.id),
        supabase
          .from("petrol_allowances")
          .select("allowance_date, amount, brought_bike, is_qualifying_day")
          .eq("employee_id", employee.id)
          .gte("allowance_date", monthStart),
        supabase
          .from("employee_expenses")
          .select("amount, status")
          .eq("employee_id", employee.id)
          .eq("status", "Approved")
          .gte("expense_date", monthStart),
        supabase
          .from("uniform_fines")
          .select("amount, status")
          .eq("employee_id", employee.id)
          .gte("fine_date", monthStart),
        supabase
          .from("leave_requests")
          .select("id, status")
          .eq("employee_id", employee.id)
          .eq("status", "Pending"),
        supabase.rpc("get_all_shared_tasks"),
      ]);

      if (cancelled) return;

      const attData = (attRes.data ?? []) as DbAttendanceRecord[];
      const petData = (petRes.data ?? []) as Array<{
        allowance_date?: string;
        amount: number;
        brought_bike: boolean;
        is_qualifying_day: boolean;
      }>;
      const petDateSet = new Set(
        petData.map((p) => p.allowance_date).filter(Boolean)
      );
      const extraBikePetrol =
        attData.filter(
          (a) =>
            a.bike_brought &&
            a.status !== "Absent" &&
            !petDateSet.has(a.attendance_date)
        ).length * 40;

      setAttendance(attData);
      setBookings(bookingList);
      setSalary((salaryRes.data ?? null) as DbSalaryPayment | null);
      setAdvances((advRes.data ?? []) as DbAdvancePayment[]);
      setPetrolTotal(
        petData
          .filter((p) => p.is_qualifying_day && p.brought_bike)
          .reduce((sum, p) => sum + Number(p.amount ?? 0), 0) + extraBikePetrol
      );
      setExpensesTotal(
        ((expRes.data ?? []) as Array<{ amount: number }>).reduce(
          (sum, ex) => sum + Number(ex.amount ?? 0),
          0
        )
      );
      setFinesTotal(
        ((fineRes.data ?? []) as Array<{ amount: number; status: string }>)
          .filter((f) => f.status !== "Waived")
          .reduce((sum, f) => sum + Number(f.amount ?? 0), 0)
      );
      setPendingLeavesCount((leaveRes.data ?? []).length);
      setTasksCount(
        ((taskRes.data ?? []) as Array<{ status: string }>).filter(
          (t) => t.status !== "Completed"
        ).length
      );
      setLoading(false);
    };

    loadAll().catch(() => {
      if (!cancelled) setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [employee, monthStart]);

  if (!employee) return null;

  const presentCount = attendance.filter((a) => a.status === "Present").length;
  const halfDayCount = attendance.filter((a) => a.status === "Half Day").length;
  const workingDays = presentCount + halfDayCount * 0.5;
  const dayShifts = attendance.filter(
    (a) =>
      a.status !== "Absent" &&
      (a.duty_slot === "Day" || a.duty_slot === "Day + Night")
  ).length;
  const nightShifts = attendance.filter(
    (a) =>
      a.status !== "Absent" &&
      (a.duty_slot === "Night" || a.duty_slot === "Day + Night")
  ).length;

  const pendingAdvance = advances.reduce((sum, adv) => {
    if (adv.status === "Approved" || adv.status === "Partially Recovered") {
      const approved = adv.approved_amount ?? adv.requested_amount;
      return sum + Math.max(0, approved - adv.recovered_amount);
    }
    return sum;
  }, 0);

  const liveCalc = calculateCentralizedSalary({
    employeeType: employee.employee_type,
    monthlySalary: Number(employee.monthly_salary ?? 0),
    dailyWage: Number(employee.daily_wage ?? 0),
    nonOperationalDailyWage: Number(
      employee.non_operational_daily_wage ?? employee.daily_wage ?? 0
    ),
    attendance: attendance.map((a) => ({
      status: a.status,
      duty_slot: a.duty_slot,
      work_mode: a.work_mode,
      daily_earning: a.daily_earning,
      bike_brought: a.bike_brought,
    })),
    nightDutyPayment: 0,
    petrolAllowance: petrolTotal,
    approvedExpenses: expensesTotal,
    advanceDeduction: pendingAdvance,
    fineDeduction: finesTotal,
    paidAmount: 0,
  });

  const displaySalary = salary ? salary.final_salary : liveCalc.finalSalary;
  const upcomingCount = bookings.filter((b) => b.event_date >= today).length;
  const unreadNotif = context?.unreadNotificationCount ?? 0;

  const menuRows = [
    {
      label: "Leave Request",
      href: "/employee/leaves",
      icon: CalendarPlus,
      badge: pendingLeavesCount > 0 ? `${pendingLeavesCount} Pending` : undefined,
    },
    {
      label: "Team Tasks",
      href: "/employee/tasks",
      icon: ClipboardCheck,
      badge: tasksCount > 0 ? `${tasksCount} Open` : undefined,
    },
    {
      label: "Today & Upcoming Bookings",
      href: "/employee/bookings",
      icon: Calendar,
      badge: upcomingCount > 0 ? `${upcomingCount}` : undefined,
    },
    {
      label: "Notifications",
      href: "/employee/notifications",
      icon: Bell,
      badge: unreadNotif > 0 ? `${unreadNotif} New` : undefined,
    },
    {
      label: "Rules and Regulations",
      href: "/employee/rules",
      icon: ScrollText,
    },
    {
      label: "My Profile",
      href: "/employee/profile",
      icon: User,
      badge: !employee.photo_url ? "Upload Photo" : undefined,
    },
  ];

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      {/* Welcome Header */}
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-amber-500/35 bg-surface/95 p-4 shadow-lg shadow-black/40">
        <div className="flex items-center gap-3.5 min-w-0">
          {employee.signed_photo_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={employee.signed_photo_url}
              alt={employee.full_name}
              className="h-14 w-14 shrink-0 rounded-full object-cover ring-2 ring-amber-400/60"
            />
          ) : (
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-amber-500/40 bg-surface-elevated text-lg font-bold text-amber-300">
              {employee.full_name.slice(0, 2).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-lg font-bold text-white sm:text-xl">
                Welcome, {employee.full_name.split(" ")[0]}
              </h1>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  employee.status === "Active"
                    ? "bg-emerald-500 text-zinc-950"
                    : "bg-rose-600 text-white"
                }`}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-current" />
                {employee.status}
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              Employee Dashboard &bull; {employee.employee_type}
            </p>
          </div>
        </div>
      </div>

      {/* Monthly Working Days Summary */}
      <div className="grid grid-cols-3 items-center gap-2 rounded-2xl border border-amber-500/40 bg-surface/95 px-4 py-3.5 shadow-md">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-500/35 bg-amber-500/10 text-amber-400">
            <Calendar className="h-5 w-5" />
          </div>
          <span className="text-xs font-medium leading-tight text-foreground">
            Monthly Working Days
          </span>
        </div>
        <div className="text-center border-x border-amber-500/20 px-2">
          <p className="text-base font-bold text-amber-300 sm:text-lg">
            {loading ? "—" : `${workingDays} / 26`}
          </p>
          <p className="text-[11px] text-muted-foreground">Total Days</p>
        </div>
        <div className="flex items-center justify-around text-center">
          <div>
            <p className="flex items-center justify-center gap-1 text-[11px] text-amber-300">
              <Sun className="h-3 w-3" /> Day
            </p>
            <p className="text-base font-bold text-white">{dayShifts}</p>
          </div>
          <div>
            <p className="flex items-center justify-center gap-1 text-[11px] text-amber-300">
              <Moon className="h-3 w-3" /> Night
            </p>
            <p className="text-base font-bold text-white">{nightShifts}</p>
          </div>
        </div>
      </div>

      {/* Morning & Night Shift Cards */}
      <div className="grid grid-cols-2 gap-3">
        <Link
          href="/employee/attendance"
          className="flex items-center gap-3 rounded-2xl border border-amber-500/40 bg-surface/95 p-3.5 transition-colors hover:border-amber-400"
        >
          <Sun className="h-6 w-6 shrink-0 text-amber-400" />
          <div>
            <p className="text-xs text-muted-foreground">Day Shift</p>
            <p className="text-xl font-bold text-white">{dayShifts}</p>
          </div>
        </Link>
        <Link
          href="/employee/attendance"
          className="flex items-center gap-3 rounded-2xl border border-amber-500/40 bg-surface/95 p-3.5 transition-colors hover:border-amber-400"
        >
          <Moon className="h-6 w-6 shrink-0 text-amber-400" />
          <div>
            <p className="text-xs text-muted-foreground">Night Shift</p>
            <p className="text-xl font-bold text-white">{nightShifts}</p>
          </div>
        </Link>
      </div>

      {/* 5-Box Financial Strip */}
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
        <Link
          href="/employee/salary"
          className="flex flex-col items-center rounded-xl border border-emerald-500/45 bg-surface/95 p-2.5 text-center transition-colors hover:border-emerald-400"
        >
          <IndianRupee className="h-5 w-5 text-emerald-400" />
          <span className="mt-1 text-[11px] text-muted-foreground">Salary</span>
          <span className="mt-0.5 text-xs font-bold text-white">
            {formatINR(displaySalary)}
          </span>
        </Link>
        <Link
          href="/employee/advances"
          className="flex flex-col items-center rounded-xl border border-amber-500/40 bg-surface/95 p-2.5 text-center transition-colors hover:border-amber-400"
        >
          <HandCoins className="h-5 w-5 text-amber-400" />
          <span className="mt-1 text-[11px] text-muted-foreground">
            Advance
          </span>
          <span className="mt-0.5 text-xs font-bold text-white">
            {formatINR(pendingAdvance)}
          </span>
        </Link>
        <Link
          href="/employee/petrol"
          className="flex flex-col items-center rounded-xl border border-amber-500/40 bg-surface/95 p-2.5 text-center transition-colors hover:border-amber-400"
        >
          <Fuel className="h-5 w-5 text-amber-400" />
          <span className="mt-1 text-[11px] text-muted-foreground">Petrol</span>
          <span className="mt-0.5 text-xs font-bold text-white">
            {formatINR(petrolTotal)}
          </span>
        </Link>
        <Link
          href="/employee/expenses"
          className="flex flex-col items-center rounded-xl border border-emerald-500/40 bg-surface/95 p-2.5 text-center transition-colors hover:border-emerald-400"
        >
          <Receipt className="h-5 w-5 text-emerald-400" />
          <span className="mt-1 text-[11px] text-muted-foreground">
            Expenses
          </span>
          <span className="mt-0.5 text-xs font-bold text-white">
            {formatINR(expensesTotal)}
          </span>
        </Link>
        <Link
          href="/employee/fines"
          className="flex flex-col items-center rounded-xl border border-rose-500/45 bg-surface/95 p-2.5 text-center transition-colors hover:border-rose-400"
        >
          <AlertTriangle className="h-5 w-5 text-rose-400" />
          <span className="mt-1 text-[11px] text-muted-foreground">Fine</span>
          <span className="mt-0.5 text-xs font-bold text-white">
            {formatINR(finesTotal)}
          </span>
        </Link>
      </div>

      {/* Gold Primary CTA: Mark Attendance */}
      <Link
        href="/employee/attendance"
        className="flex items-center justify-between rounded-2xl bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 px-4 py-3.5 text-zinc-950 shadow-lg shadow-amber-500/20 transition-transform active:scale-[0.99]"
      >
        <div className="flex items-center gap-3">
          <CalendarCheck2 className="h-6 w-6 shrink-0" />
          <span className="border-l border-zinc-950/30 pl-3 text-base font-bold">
            Mark Attendance
          </span>
        </div>
        <ChevronRight className="h-5 w-5" />
      </Link>

      {/* Menu List Rows */}
      <div className="space-y-2.5">
        {menuRows.map((row) => {
          const Icon = row.icon;
          return (
            <Link
              key={row.href}
              href={row.href}
              className="flex items-center justify-between rounded-2xl border border-amber-500/40 bg-surface/95 px-4 py-3 text-foreground transition-colors hover:border-amber-400 hover:bg-surface-elevated"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Icon className="h-5 w-5 shrink-0 text-amber-400" />
                <span className="truncate border-l border-amber-500/25 pl-3 text-sm font-semibold text-white">
                  {row.label}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {row.badge && (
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

export default function EmployeeDashboardHomePage() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-sm text-muted-foreground">
          Loading employee dashboard...
        </div>
      }
    >
      <EmployeeDashboardHomeContent />
    </Suspense>
  );
}
