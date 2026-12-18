"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Bell,
  CalendarCheck2,
  CalendarClock,
  CalendarOff,
  ClipboardCheck,
  IndianRupee,
  Wallet,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useEmployeePortal } from "@/components/layout/EmployeeShell";
import { fetchMyAssignedBookings } from "@/lib/supabase/bookings";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { StatCard } from "@/components/ui/StatCard";
import { formatINR } from "@/lib/format";
import type { EmployeeSafeAssignedBooking } from "@/types/booking";
import type { DbAttendanceRecord } from "@/types/attendance";
import type { DbAdvancePayment, DbSalaryPayment } from "@/types/finance";
import type {
  DbMonthlyLeaveBalance,
  DbOffSeasonTask,
} from "@/types/operations";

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
  const [leaveBalance, setLeaveBalance] =
    useState<DbMonthlyLeaveBalance | null>(null);
  const [pendingLeavesCount, setPendingLeavesCount] = useState(0);
  const [tasks, setTasks] = useState<DbOffSeasonTask[]>([]);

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
        balRes,
        leaveRes,
        taskRes,
      ] = await Promise.all([
        supabase
          .from("attendance_records")
          .select("id, attendance_date, duty_slot, status, corrected_at")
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
          .from("monthly_leave_balances")
          .select("*")
          .eq("employee_id", employee.id)
          .eq("leave_month", monthStart)
          .maybeSingle(),
        supabase
          .from("leave_requests")
          .select("id, status")
          .eq("employee_id", employee.id)
          .eq("status", "Pending"),
        supabase.rpc("get_all_shared_tasks"),
      ]);

      if (cancelled) return;

      setAttendance((attRes.data ?? []) as DbAttendanceRecord[]);
      setBookings(bookingList);
      setSalary((salaryRes.data ?? null) as DbSalaryPayment | null);
      setAdvances((advRes.data ?? []) as DbAdvancePayment[]);
      setLeaveBalance((balRes.data ?? null) as DbMonthlyLeaveBalance | null);
      setPendingLeavesCount((leaveRes.data ?? []).length);
      setTasks(
        ((taskRes.data ?? []) as DbOffSeasonTask[])
          .filter((t) => t.status !== "Completed")
          .slice(0, 5)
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

  const todayRecords = attendance.filter((a) => a.attendance_date === today);
  const todayBooking = bookings.find((b) => b.event_date === today) ?? null;
  const upcomingBookings = bookings
    .filter((b) => b.event_date >= today)
    .sort((a, b) => a.event_date.localeCompare(b.event_date))
    .slice(0, 4);

  const presentCount = attendance.filter((a) => a.status === "Present").length;
  const halfDayCount = attendance.filter((a) => a.status === "Half Day").length;
  const absentCount = attendance.filter((a) => a.status === "Absent").length;
  const workingDays = presentCount + halfDayCount * 0.5;

  const pendingAdvance = advances.reduce((sum, adv) => {
    if (adv.status === "Approved" || adv.status === "Partially Recovered") {
      const approved = adv.approved_amount ?? adv.requested_amount;
      return sum + Math.max(0, approved - adv.recovered_amount);
    }
    return sum;
  }, 0);

  const allocatedLeaves = leaveBalance?.allocated_paid_leaves ?? 3;
  const usedLeaves = leaveBalance?.used_paid_leaves ?? 0;
  const remainingLeaves = Math.max(0, allocatedLeaves - usedLeaves);

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <Card className="border-brand/25 bg-gradient-to-r from-surface via-surface-elevated to-brand/10">
        <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            {employee.signed_photo_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={employee.signed_photo_url}
                alt={employee.full_name}
                className="h-16 w-16 rounded-2xl object-cover ring-2 ring-brand/40"
              />
            ) : (
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-brand/20 text-lg font-bold text-brand-light ring-2 ring-brand/30">
                {employee.full_name.slice(0, 2).toUpperCase()}
              </div>
            )}
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-bold text-foreground">
                  Welcome, {employee.full_name}
                </h1>
                <Badge
                  variant={
                    employee.status === "Active" ? "success" : "danger"
                  }
                >
                  {employee.status}
                </Badge>
              </div>
              <p className="text-sm text-muted-foreground">
                Pay Type:{" "}
                <span className="font-medium text-foreground">
                  {employee.employee_type}
                </span>{" "}
                &bull; Today ({today}):{" "}
                {todayRecords.length > 0 ? (
                  <span className="font-medium text-emerald-400">
                    {todayRecords
                      .map((r) => `${r.duty_slot}: ${r.status}`)
                      .join(", ")}
                  </span>
                ) : (
                  <span className="font-medium text-amber-700">
                    Not marked yet
                  </span>
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link href="/employee/attendance">
              <Button size="sm">
                <CalendarCheck2 className="h-4 w-4" />
                Mark Attendance
              </Button>
            </Link>
            <Link href="/employee/leaves">
              <Button variant="secondary" size="sm">
                <CalendarOff className="h-4 w-4" />
                Apply Leave
              </Button>
            </Link>
            {!employee.photo_url && (
              <Link href="/employee/profile">
                <Button variant="secondary" size="sm">
                  Upload Photo
                </Button>
              </Link>
            )}
          </div>
        </CardContent>
      </Card>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Monthly Working Days"
          value={loading ? "—" : `${workingDays}`}
          subtitle={`${presentCount} Present · ${halfDayCount} Half · ${absentCount} Absent`}
          icon={CalendarCheck2}
          tone="purple"
        />
        <StatCard
          label="This Month Salary"
          value={loading ? "—" : formatINR(salary?.final_salary ?? 0)}
          subtitle={
            salary
              ? `Paid ${formatINR(salary.paid_amount)} · Pending ${formatINR(
                  salary.pending_amount
                )}`
              : "Not generated for this month yet"
          }
          icon={IndianRupee}
          tone="emerald"
        />
        <StatCard
          label="Pending Advance"
          value={loading ? "—" : formatINR(pendingAdvance)}
          subtitle="Outstanding recoverable balance"
          icon={Wallet}
          tone="amber"
        />
        <StatCard
          label="Remaining Paid Leaves"
          value={loading ? "—" : `${remainingLeaves} / ${allocatedLeaves}`}
          subtitle={`${pendingLeavesCount} pending request(s) · ${
            context?.unreadNotificationCount ?? 0
          } unread alert(s)`}
          icon={CalendarOff}
          tone="sky"
        />
      </div>

      {/* Today's Booking + Upcoming Bookings + Off-Season Tasks */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <CalendarClock className="h-4 w-4 text-brand-light" />
                Today &amp; Upcoming Bookings
              </CardTitle>
              <CardDescription>
                Assigned event schedule (date, venue &amp; duty timings)
              </CardDescription>
            </div>
            <Link href="/employee/bookings">
              <Button variant="ghost" size="sm">
                View All
              </Button>
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {todayBooking && (
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="success">Today&apos;s Duty</Badge>
                  <span className="text-xs font-medium text-emerald-800">
                    {todayBooking.start_time.slice(0, 5)} –{" "}
                    {todayBooking.end_time.slice(0, 5)}
                  </span>
                </div>
                <p className="mt-2 text-sm font-semibold text-foreground">
                  {todayBooking.venue}
                </p>
                {todayBooking.items_to_carry && (
                  <p className="mt-1 text-xs text-emerald-900">
                    Items to Carry: {todayBooking.items_to_carry}
                  </p>
                )}
              </div>
            )}

            {upcomingBookings.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No upcoming assigned bookings.
              </p>
            ) : (
              <div className="space-y-2.5">
                {upcomingBookings.map((booking) => (
                  <div
                    key={booking.assignment_id}
                    className="flex items-center justify-between rounded-xl border border-border bg-surface-elevated p-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">
                        {booking.venue}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {booking.event_date} &bull;{" "}
                        {booking.start_time.slice(0, 5)} –{" "}
                        {booking.end_time.slice(0, 5)}
                      </p>
                      {booking.items_to_carry && (
                        <p className="mt-0.5 truncate text-[11px] text-violet-700">
                          Carry: {booking.items_to_carry}
                        </p>
                      )}
                    </div>
                    <Badge variant="purple">Assigned</Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <ClipboardCheck className="h-4 w-4 text-brand-light" />
                Team Tasks
              </CardTitle>
              <CardDescription>
                Active tasks across the team
              </CardDescription>
            </div>
            <Link href="/employee/tasks">
              <Button variant="ghost" size="sm">
                Manage Tasks
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            {tasks.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No pending or in-progress tasks assigned.
              </p>
            ) : (
              <div className="space-y-2.5">
                {tasks.map((task) => (
                  <div
                    key={task.id}
                    className="flex items-center justify-between rounded-xl border border-border bg-surface-elevated p-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">
                        {task.title}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {task.category} &bull; Due {task.due_date}
                      </p>
                    </div>
                    <Badge
                      variant={
                        task.status === "In Progress" ? "info" : "warning"
                      }
                    >
                      {task.status}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Quick Action Bar for Notifications */}
      <Card>
        <CardContent className="flex flex-col items-start justify-between gap-3 p-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand/15 text-brand-light">
              <Bell className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">
                {context?.unreadNotificationCount ?? 0} Unread Notification(s)
              </p>
              <p className="text-xs text-muted-foreground">
                Stay updated on booking assignments, salary payments, leave &amp;
                advance decisions.
              </p>
            </div>
          </div>
          <Link href="/employee/notifications">
            <Button variant="secondary" size="sm">
              Open Notifications
            </Button>
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}

export default function EmployeeDashboardHomePage() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-sm text-muted-foreground">
          Loading dashboard...
        </div>
      }
    >
      <EmployeeDashboardHomeContent />
    </Suspense>
  );
}
