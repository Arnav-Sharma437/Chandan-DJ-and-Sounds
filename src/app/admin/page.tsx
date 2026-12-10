"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  CalendarCheck,
  CalendarClock,
  IndianRupee,
  RefreshCw,
  UserCheck,
  UserX,
  Users,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  PageHeader,
  StatCard,
} from "@/components/ui";
import { createClient } from "@/lib/supabase/client";
import { formatINR } from "@/data/mockData";

interface DashboardState {
  totalEmployees: number;
  activeEmployees: number;
  presentToday: number;
  absentToday: number;
  upcomingBookings: Array<{
    id: string;
    booking_code: string;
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
  recentNotifications: Array<{
    id: string;
    title: string;
    message: string;
    type: string;
    created_at: string;
  }>;
  weeklyOverview: Array<{
    day: string;
    present: number;
    absent: number;
  }>;
}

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

    const [empRes, attRes, bkRes, lvRes, salRes, notRes] = await Promise.all([
      supabase.from("employees").select("id, status"),
      supabase
        .from("attendance_records")
        .select("id, attendance_date, status")
        .gte("attendance_date", weekStartStr)
        .lte("attendance_date", todayStr),
      supabase
        .from("bookings")
        .select(
          "id, booking_code, event_title, venue, event_date, start_time, end_time, required_crew, status, booking_assignments(id)"
        )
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
      supabase
        .from("notifications")
        .select("id, title, message, type, created_at")
        .order("created_at", { ascending: false })
        .limit(4),
    ]);

    const firstErr =
      empRes.error ||
      attRes.error ||
      bkRes.error ||
      lvRes.error ||
      salRes.error ||
      notRes.error;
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
      recentNotifications: notRes.data ?? [],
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
      <PageHeader
        title="Admin Dashboard"
        description="Live crew overview, event bookings, attendance, and payroll status for Chandan DJ & Sounds."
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
            <Link href="/assign-bookings">
              <Button variant="secondary" size="sm">
                Assign Crew
              </Button>
            </Link>
            <Link href="/bookings">
              <Button size="sm">View Bookings</Button>
            </Link>
          </>
        }
      />

      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-sm text-rose-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      {loading || !data ? (
        <div className="flex items-center justify-center rounded-xl border border-border bg-surface/95 py-20 text-sm text-muted-foreground">
          Loading live dashboard metrics from Supabase...
        </div>
      ) : (
        <>
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <StatCard
              label="Total Employees"
              value={data.totalEmployees}
              subtitle={`${data.activeEmployees} Active staff`}
              icon={Users}
              tone="purple"
            />
            <StatCard
              label="Present Today"
              value={data.presentToday}
              subtitle="Present & Half Day duties"
              icon={UserCheck}
              tone="emerald"
            />
            <StatCard
              label="Absent Today"
              value={data.absentToday}
              subtitle="Marked absent today"
              icon={UserX}
              tone="rose"
            />
            <StatCard
              label="Upcoming Bookings"
              value={data.upcomingBookings.length}
              subtitle="Confirmed & crew pending"
              icon={CalendarClock}
              tone="sky"
            />
            <StatCard
              label="Pending Leave Requests"
              value={data.pendingLeaves.length}
              subtitle="Awaiting Admin review"
              icon={CalendarCheck}
              tone="amber"
            />
            <StatCard
              label="Pending Salary Payments"
              value={formatINR(data.pendingSalaryTotal)}
              subtitle={`${data.pendingSalaries.length} pending payout(s)`}
              icon={IndianRupee}
              tone="purple"
            />
          </section>

          <section className="grid gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2">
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
                <div className="grid grid-cols-7 gap-2 pt-2 sm:gap-4">
                  {data.weeklyOverview.map((item, idx) => {
                    const total = item.present + item.absent;
                    const presentPct =
                      total > 0 ? Math.round((item.present / total) * 100) : 0;
                    return (
                      <div
                        key={`${item.day}-${idx}`}
                        className="flex flex-col items-center gap-2"
                      >
                        <div className="flex h-36 w-full max-w-[44px] flex-col justify-end overflow-hidden rounded-lg border border-border bg-surface-elevated p-1">
                          <div
                            className="w-full rounded-md bg-gradient-to-t from-violet-600 to-violet-400 transition-all"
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
                  <CardTitle>Recent Activities</CardTitle>
                  <CardDescription>Latest system alerts</CardDescription>
                </div>
                <Link href="/notifications">
                  <Button variant="ghost" size="sm">
                    All
                  </Button>
                </Link>
              </CardHeader>
              <CardContent className="space-y-3">
                {data.recentNotifications.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    No recent notifications yet.
                  </p>
                ) : (
                  data.recentNotifications.map((act) => (
                    <div
                      key={act.id}
                      className="rounded-lg border border-border/70 bg-surface-elevated/50 p-3 text-xs"
                    >
                      <p className="font-semibold text-foreground">
                        {act.title}
                      </p>
                      <p className="mt-0.5 text-muted-foreground">
                        {act.message}
                      </p>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </section>

          <section className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2">
                <div>
                  <CardTitle>Upcoming Bookings</CardTitle>
                  <CardDescription>Events &amp; crew readiness</CardDescription>
                </div>
                <Link href="/bookings">
                  <Button variant="ghost" size="sm">
                    Manage <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </Link>
              </CardHeader>
              <CardContent className="space-y-3">
                {data.upcomingBookings.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    No upcoming bookings scheduled.
                  </p>
                ) : (
                  data.upcomingBookings.map((b) => (
                    <div
                      key={b.id}
                      className="flex flex-col justify-between gap-2 rounded-lg border border-border/80 bg-surface-elevated/50 p-3.5 sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0 space-y-1">
                        <p className="truncate text-sm font-semibold text-foreground">
                          {b.booking_code} · {b.event_title}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {b.venue} · {b.event_date}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <Badge
                          variant={
                            b.booking_assignments.length >= b.required_crew
                              ? "success"
                              : "warning"
                          }
                        >
                          {b.booking_assignments.length}/{b.required_crew} Crew
                        </Badge>
                        <Badge
                          variant={
                            b.status === "Confirmed" ? "purple" : "warning"
                          }
                        >
                          {b.status}
                        </Badge>
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2">
                <div>
                  <CardTitle>Pending Approvals &amp; Payouts</CardTitle>
                  <CardDescription>
                    Leave requests and salary payouts
                  </CardDescription>
                </div>
                <Link href="/salary-payments">
                  <Button variant="ghost" size="sm">
                    Payroll <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </Link>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Leave Requests ({data.pendingLeaves.length})
                  </p>
                  {data.pendingLeaves.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      No pending leave requests.
                    </p>
                  ) : (
                    data.pendingLeaves.map((lv) => (
                      <div
                        key={lv.id}
                        className="flex items-center justify-between gap-3 rounded-lg border border-border/80 bg-surface-elevated/50 px-3.5 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-foreground">
                            {lv.employee?.full_name ?? "Employee"}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            {lv.leave_type} · {lv.from_date} ({lv.days_count}d)
                          </p>
                        </div>
                        <Badge variant="warning">Pending</Badge>
                      </div>
                    ))
                  )}
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Pending Salaries ({data.pendingSalaries.length})
                  </p>
                  {data.pendingSalaries.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      All salaries settled.
                    </p>
                  ) : (
                    data.pendingSalaries.map((sal) => (
                      <div
                        key={sal.id}
                        className="flex items-center justify-between gap-3 rounded-lg border border-border/80 bg-surface-elevated/50 px-3.5 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-foreground">
                            {sal.employee?.full_name ?? "Employee"}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            {sal.salary_month.slice(0, 7)}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-semibold text-foreground">
                            {formatINR(sal.pending_amount)}
                          </p>
                          <Badge
                            variant={
                              sal.status === "Partial" ? "info" : "warning"
                            }
                          >
                            {sal.status}
                          </Badge>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </CardContent>
            </Card>
          </section>
        </>
      )}
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center rounded-xl border border-border bg-surface/95 py-20 text-sm text-muted-foreground">
          Loading dashboard...
        </div>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}
