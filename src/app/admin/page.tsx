"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  Bell,
  BookOpen,
  CalendarCheck,
  CalendarClock,
  CalendarPlus,
  ChevronRight,
  ClipboardCheck,
  Fuel,
  HandCoins,
  IndianRupee,
  Receipt,
  RefreshCw,
  ScrollText,
  Settings,
  ShieldAlert,
  UserCheck,
  UserPlus,
  UserX,
  Users,
  Wrench,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui";
import { createClient } from "@/lib/supabase/client";
import { formatINR } from "@/lib/format";

interface DashboardState {
  totalEmployees: number;
  activeEmployees: number;
  presentToday: number;
  absentToday: number;
  upcomingBookings: Array<{
    id: string;
    event_title: string;
    venue: string;
    event_date: string;
    start_time: string;
    end_time: string;
    required_crew: number;
    status: string;
    booking_assignments: Array<{ id: string }>;
  }>;
  pendingLeaves: Array<{
    id: string;
    leave_type: string;
    from_date: string;
    days_count: number;
    employee: { full_name: string } | null;
  }>;
  pendingSalaries: Array<{
    id: string;
    salary_month: string;
    pending_amount: number;
    status: string;
    employee: { full_name: string } | null;
  }>;
  pendingSalaryTotal: number;
  weeklyOverview: Array<{
    day: string;
    present: number;
    absent: number;
  }>;
}

const MODULE_TILES = [
  { label: "Attendance", href: "/attendance", icon: CalendarCheck },
  { label: "Salary", href: "/salary-payments", icon: IndianRupee },
  { label: "Advance", href: "/advance-payments", icon: HandCoins },
  { label: "Petrol Allowance", href: "/petrol-allowance", icon: Fuel },
  { label: "Expenses", href: "/expenses", icon: Receipt },
  { label: "Leave Request", href: "/leave-management", icon: CalendarClock },
  { label: "Team Tasks", href: "/off-season-tasks", icon: Wrench },
  { label: "Employees", href: "/employees", icon: Users },
  { label: "Uniform & Fine", href: "/uniform-fine", icon: ShieldAlert },
  { label: "Daily Book", href: "/daily-book", icon: BookOpen },
  { label: "Reports", href: "/reports", icon: BarChart3 },
  { label: "Settings", href: "/settings", icon: Settings },
];

function DashboardContent() {
  const [data, setData] = useState<DashboardState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async (): Promise<DashboardState> => {
    const supabase = createClient();
    const now = new Date();
    const todayStr = now.toISOString().slice(0, 10);
    const sevenDaysAgo = new Date(now);
    sevenDaysAgo.setDate(now.getDate() - 6);
    const weekStartStr = sevenDaysAgo.toISOString().slice(0, 10);

    const [empRes, attRes, bkRes, lvRes, salRes] = await Promise.all([
      supabase.from("employees").select("id, status"),
      supabase
        .from("attendance_records")
        .select("id, attendance_date, status")
        .gte("attendance_date", weekStartStr)
        .lte("attendance_date", todayStr),
      supabase
        .from("bookings")
        .select(
          "id, event_title, venue, event_date, start_time, end_time, required_crew, status, booking_assignments(id)"
        )
        .gte("event_date", todayStr)
        .in("status", ["Confirmed", "Crew Pending", "In Progress"])
        .order("event_date", { ascending: true })
        .limit(5),
      supabase
        .from("leave_requests")
        .select(
          "id, leave_type, from_date, days_count, employee:employees(full_name)"
        )
        .eq("status", "Pending")
        .order("created_at", { ascending: false })
        .limit(5),
      supabase
        .from("salary_payments")
        .select(
          "id, salary_month, pending_amount, status, employee:employees(full_name)"
        )
        .in("status", ["Pending", "Partial"])
        .order("salary_month", { ascending: false })
        .limit(5),
    ]);

    const firstErr =
      empRes.error ||
      attRes.error ||
      bkRes.error ||
      lvRes.error ||
      salRes.error;
    if (firstErr) throw new Error(firstErr.message);

    const emps = empRes.data ?? [];
    const atts = attRes.data ?? [];
    const todayAtts = atts.filter((a) => a.attendance_date === todayStr);

    const weeklyOverview: DashboardState["weeklyOverview"] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const iso = d.toISOString().slice(0, 10);
      const dayLabel = d.toLocaleDateString("en-IN", { weekday: "short" });
      const dayRows = atts.filter((a) => a.attendance_date === iso);
      weeklyOverview.push({
        day: dayLabel,
        present: dayRows.filter((a) => a.status !== "Absent").length,
        absent: dayRows.filter((a) => a.status === "Absent").length,
      });
    }

    const pendingSalaries = (salRes.data ?? []) as unknown as DashboardState["pendingSalaries"];
    const pendingSalaryTotal = pendingSalaries.reduce(
      (s, r) => s + Number(r.pending_amount),
      0
    );

    return {
      totalEmployees: emps.length,
      activeEmployees: emps.filter((e) => e.status === "Active").length,
      presentToday: todayAtts.filter((a) => a.status !== "Absent").length,
      absentToday: todayAtts.filter((a) => a.status === "Absent").length,
      upcomingBookings: (bkRes.data ?? []) as unknown as DashboardState["upcomingBookings"],
      pendingLeaves: (lvRes.data ?? []) as unknown as DashboardState["pendingLeaves"],
      pendingSalaries,
      pendingSalaryTotal,
      weeklyOverview,
    };
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await loadDashboard());
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load dashboard."
      );
    } finally {
      setLoading(false);
    }
  }, [loadDashboard]);

  useEffect(() => {
    let cancelled = false;
    loadDashboard()
      .then((res) => {
        if (!cancelled) {
          setData(res);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load dashboard."
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [loadDashboard]);

  return (
    <div className="space-y-6">
      {/* Header & Top Action Pills */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Admin Dashboard
          </h1>
          <p className="text-xs text-muted-foreground">
            Chandan DJ &amp; Sounds — Crew, Attendance, Payroll &amp; Bookings
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void refresh()}
            disabled={loading}
            className="rounded-full"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
            />
            Refresh
          </Button>
          <Link href="/assign-bookings">
            <Button variant="secondary" size="sm" className="rounded-full">
              Assign Crew
            </Button>
          </Link>
          <Link href="/bookings">
            <Button size="sm" className="rounded-full">
              <CalendarClock className="h-3.5 w-3.5" />
              View Bookings
            </Button>
          </Link>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-sm text-rose-300">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      {loading || !data ? (
        <div className="flex items-center justify-center rounded-2xl border border-amber-500/30 bg-surface/95 py-20 text-sm text-muted-foreground">
          Loading live dashboard metrics...
        </div>
      ) : (
        <>
          {/* Quick Module Grid (All Modules Accessible) */}
          <section className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 lg:grid-cols-6">
            {MODULE_TILES.map((tile) => {
              const Icon = tile.icon;
              return (
                <Link
                  key={tile.href}
                  href={tile.href}
                  className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-amber-500/35 bg-surface/95 p-3 text-center transition-all hover:border-amber-400 hover:bg-surface-elevated active:scale-95"
                >
                  <Icon className="h-6 w-6 text-amber-400" />
                  <span className="text-xs font-medium leading-tight text-white">
                    {tile.label}
                  </span>
                </Link>
              );
            })}
          </section>

          {/* Featured Gold Rows */}
          <section className="space-y-2.5">
            <Link
              href="/bookings"
              className="flex items-center justify-between rounded-2xl border border-amber-500/45 bg-surface/95 px-4 py-3 transition-colors hover:border-amber-400"
            >
              <div className="flex items-center gap-3">
                <CalendarClock className="h-5 w-5 text-amber-400" />
                <span className="border-l border-amber-500/25 pl-3 text-sm font-semibold text-white">
                  Today &amp; Upcoming Bookings
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="purple">{data.upcomingBookings.length}</Badge>
                <ChevronRight className="h-4 w-4 text-amber-400" />
              </div>
            </Link>
            <Link
              href="/notifications"
              className="flex items-center justify-between rounded-2xl border border-amber-500/35 bg-surface/95 px-4 py-3 transition-colors hover:border-amber-400"
            >
              <div className="flex items-center gap-3">
                <Bell className="h-5 w-5 text-amber-400" />
                <span className="border-l border-amber-500/25 pl-3 text-sm font-semibold text-white">
                  Notifications
                </span>
              </div>
              <ChevronRight className="h-4 w-4 text-amber-400" />
            </Link>
            <Link
              href="/rules-regulations"
              className="flex items-center justify-between rounded-2xl border border-amber-500/35 bg-surface/95 px-4 py-3 transition-colors hover:border-amber-400"
            >
              <div className="flex items-center gap-3">
                <ScrollText className="h-5 w-5 text-amber-400" />
                <span className="border-l border-amber-500/25 pl-3 text-sm font-semibold text-white">
                  Rules &amp; Regulations
                </span>
              </div>
              <ChevronRight className="h-4 w-4 text-amber-400" />
            </Link>
          </section>

          {/* 4-Box Live Stat Strip (Gold / Green / Red / Gold) */}
          <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Link
              href="/employees"
              className="flex flex-col items-center justify-center rounded-2xl border border-amber-500/40 bg-surface/95 p-4 text-center transition-colors hover:border-amber-400"
            >
              <Users className="h-6 w-6 text-amber-400" />
              <p className="mt-1.5 text-xs text-muted-foreground">
                Total Employees
              </p>
              <p className="mt-0.5 text-2xl font-bold text-white">
                {data.totalEmployees}
              </p>
            </Link>

            <Link
              href="/attendance"
              className="flex flex-col items-center justify-center rounded-2xl border border-emerald-500/50 bg-emerald-500/5 p-4 text-center transition-colors hover:border-emerald-400"
            >
              <UserCheck className="h-6 w-6 text-emerald-400" />
              <p className="mt-1.5 text-xs text-emerald-300">Present Today</p>
              <p className="mt-0.5 text-2xl font-bold text-white">
                {data.presentToday}
              </p>
            </Link>

            <Link
              href="/attendance"
              className="flex flex-col items-center justify-center rounded-2xl border border-rose-500/50 bg-rose-500/5 p-4 text-center transition-colors hover:border-rose-400"
            >
              <UserX className="h-6 w-6 text-rose-400" />
              <p className="mt-1.5 text-xs text-rose-300">Absent Today</p>
              <p className="mt-0.5 text-2xl font-bold text-white">
                {data.absentToday}
              </p>
            </Link>

            <Link
              href="/bookings"
              className="flex flex-col items-center justify-center rounded-2xl border border-amber-500/40 bg-surface/95 p-4 text-center transition-colors hover:border-amber-400"
            >
              <CalendarCheck className="h-6 w-6 text-amber-400" />
              <p className="mt-1.5 text-xs text-muted-foreground">
                Upcoming Bookings
              </p>
              <p className="mt-0.5 text-2xl font-bold text-white">
                {data.upcomingBookings.length}
              </p>
            </Link>
          </section>

          {/* Quick Add Row */}
          <section className="space-y-2.5">
            <h2 className="text-sm font-bold text-white">Quick Add</h2>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <Link
                href="/bookings"
                className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-amber-500/40 bg-surface/95 p-3.5 text-center transition-colors hover:border-amber-400"
              >
                <CalendarPlus className="h-5 w-5 text-amber-400" />
                <span className="text-xs font-medium text-white">
                  Add Booking
                </span>
              </Link>
              <Link
                href="/employees"
                className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-amber-500/40 bg-surface/95 p-3.5 text-center transition-colors hover:border-amber-400"
              >
                <UserPlus className="h-5 w-5 text-amber-400" />
                <span className="text-xs font-medium text-white">
                  Add Employee
                </span>
              </Link>
              <Link
                href="/off-season-tasks"
                className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-amber-500/40 bg-surface/95 p-3.5 text-center transition-colors hover:border-amber-400"
              >
                <ClipboardCheck className="h-5 w-5 text-amber-400" />
                <span className="text-xs font-medium text-white">
                  Create Task
                </span>
              </Link>
              <Link
                href="/daily-book"
                className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-amber-500/40 bg-surface/95 p-3.5 text-center transition-colors hover:border-amber-400"
              >
                <BookOpen className="h-5 w-5 text-amber-400" />
                <span className="text-xs font-medium text-white">
                  Daily Book
                </span>
              </Link>
            </div>
          </section>

          {/* 7-Day Attendance Overview & Pending Payouts */}
          <section className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2">
                <div>
                  <CardTitle>Attendance Overview</CardTitle>
                  <CardDescription>
                    7-day live crew attendance vs absence
                  </CardDescription>
                </div>
                <Link href="/attendance">
                  <Button variant="ghost" size="sm">
                    Details <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </Link>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-7 gap-2 pt-2 sm:gap-3">
                  {data.weeklyOverview.map((item, idx) => {
                    const total = item.present + item.absent;
                    const presentPct =
                      total > 0 ? Math.round((item.present / total) * 100) : 0;
                    return (
                      <div
                        key={`${item.day}-${idx}`}
                        className="flex flex-col items-center gap-2"
                      >
                        <div className="flex h-32 w-full max-w-[40px] flex-col justify-end overflow-hidden rounded-lg border border-amber-500/30 bg-surface-elevated p-1">
                          <div
                            className="w-full rounded-md bg-gradient-to-t from-amber-500 to-yellow-300 transition-all"
                            style={{ height: `${presentPct}%` }}
                          />
                        </div>
                        <div className="text-center">
                          <p className="text-xs font-semibold text-foreground">
                            {item.day}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            {item.present}/{total}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2">
                <div>
                  <CardTitle>Pending Approvals &amp; Payouts</CardTitle>
                  <CardDescription>
                    Pending leaves ({data.pendingLeaves.length}) &amp; salary
                    dues ({formatINR(data.pendingSalaryTotal)})
                  </CardDescription>
                </div>
                <Link href="/salary-payments">
                  <Button variant="ghost" size="sm">
                    Payroll <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </Link>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {data.pendingLeaves.length === 0 &&
                data.pendingSalaries.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    All leave requests and salary payouts are up to date.
                  </p>
                ) : (
                  <>
                    {data.pendingLeaves.map((lv) => (
                      <Link
                        key={lv.id}
                        href="/leave-management"
                        className="flex items-center justify-between rounded-lg border border-amber-500/25 bg-surface-elevated/60 p-3 text-xs hover:border-amber-400"
                      >
                        <div>
                          <p className="font-semibold text-foreground">
                            {lv.employee?.full_name ?? "Employee"} —{" "}
                            {lv.leave_type}
                          </p>
                          <p className="text-muted-foreground">
                            {lv.from_date} ({lv.days_count} day)
                          </p>
                        </div>
                        <Badge variant="warning">Pending Leave</Badge>
                      </Link>
                    ))}
                    {data.pendingSalaries.map((sal) => (
                      <Link
                        key={sal.id}
                        href="/salary-payments"
                        className="flex items-center justify-between rounded-lg border border-rose-500/30 bg-surface-elevated/60 p-3 text-xs hover:border-rose-400"
                      >
                        <div>
                          <p className="font-semibold text-foreground">
                            {sal.employee?.full_name ?? "Employee"} —{" "}
                            {sal.salary_month.slice(0, 7)}
                          </p>
                          <p className="text-muted-foreground">
                            Pending: {formatINR(Number(sal.pending_amount))}
                          </p>
                        </div>
                        <Badge variant="danger">{sal.status}</Badge>
                      </Link>
                    ))}
                  </>
                )}
              </CardContent>
            </Card>
          </section>
        </>
      )}
    </div>
  );
}

export default function AdminDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center py-20 text-sm text-muted-foreground">
          Loading Admin Dashboard...
        </div>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}
