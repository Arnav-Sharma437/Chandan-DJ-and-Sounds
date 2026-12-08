import Link from "next/link";
import {
  ArrowRight,
  CalendarCheck,
  CalendarClock,
  IndianRupee,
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
import {
  ATTENDANCE_RECORDS,
  BOOKINGS,
  EMPLOYEES,
  LEAVE_REQUESTS,
  RECENT_ACTIVITIES,
  SALARY_RECORDS,
  WEEKLY_ATTENDANCE_OVERVIEW,
  formatINR,
} from "@/data/mockData";

export default function DashboardPage() {
  const totalEmployees = EMPLOYEES.length;
  const presentToday = ATTENDANCE_RECORDS.filter(
    (r) => r.status === "Present" || r.status === "On Event" || r.status === "Half Day"
  ).length;
  const absentToday = ATTENDANCE_RECORDS.filter(
    (r) => r.status === "Absent"
  ).length;

  const upcomingBookings = BOOKINGS.filter((b) => b.status !== "Completed");
  const pendingLeaves = LEAVE_REQUESTS.filter((l) => l.status === "Pending");
  const pendingSalaries = SALARY_RECORDS.filter((s) => s.status !== "Paid");
  const pendingSalaryTotal = pendingSalaries.reduce(
    (sum, s) => sum + s.netPayable,
    0
  );

  const toneDot: Record<string, string> = {
    purple: "bg-violet-400",
    emerald: "bg-emerald-400",
    amber: "bg-amber-400",
    sky: "bg-sky-400",
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admin Dashboard"
        description="Live crew overview, event bookings, attendance, and payroll status for Chandan DJ & Sounds."
        actions={
          <>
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

      {/* Top 6 KPI Cards */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          label="Total Employees"
          value={totalEmployees}
          subtitle="Active DJs, Engineers & Crew"
          trend="100% Rostered"
          icon={Users}
          tone="purple"
        />
        <StatCard
          label="Present Today"
          value={presentToday}
          subtitle="On-site, godown & half-day"
          trend={`${Math.round((presentToday / totalEmployees) * 100)}% Attendance`}
          icon={UserCheck}
          tone="emerald"
        />
        <StatCard
          label="Absent Today"
          value={absentToday}
          subtitle="On approved leave"
          trend="1 Leave Active"
          icon={UserX}
          tone="rose"
        />
        <StatCard
          label="Upcoming Bookings"
          value={upcomingBookings.length}
          subtitle="Next 10 days scheduled"
          trend="2 Crew Pending"
          icon={CalendarClock}
          tone="sky"
        />
        <StatCard
          label="Pending Leave Requests"
          value={pendingLeaves.length}
          subtitle="Awaiting manager review"
          trend="Action Needed"
          icon={CalendarCheck}
          tone="amber"
        />
        <StatCard
          label="Pending Salary Payments"
          value={formatINR(pendingSalaryTotal)}
          subtitle={`${pendingSalaries.length} staff payouts pending`}
          trend="Nov 2026 Cycle"
          icon={IndianRupee}
          tone="purple"
        />
      </section>

      {/* Attendance Overview + Recent Activities */}
      <section className="grid gap-6 lg:grid-cols-3">
        {/* Attendance Overview */}
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <div>
              <CardTitle>Attendance Overview</CardTitle>
              <CardDescription>
                7-day crew attendance vs absence across events and godown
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
              {WEEKLY_ATTENDANCE_OVERVIEW.map((item) => {
                const total = item.present + item.absent;
                const presentPct = Math.round((item.present / total) * 100);
                return (
                  <div key={item.day} className="flex flex-col items-center gap-2">
                    <div className="flex h-36 w-full max-w-[44px] flex-col justify-end overflow-hidden rounded-lg border border-border bg-surface-elevated p-1">
                      <div
                        className="w-full rounded-md bg-gradient-to-t from-violet-600 to-violet-400 transition-all"
                        style={{ height: `${presentPct}%` }}
                        title={`${item.present} present, ${item.absent} absent`}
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

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4 text-xs text-muted-foreground">
              <div className="flex items-center gap-4">
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-violet-500" />
                  Present / On Event
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-surface-elevated ring-1 ring-border" />
                  Absent / Leave
                </span>
              </div>
              <span>Today: {presentToday} Present · {absentToday} Absent</span>
            </div>
          </CardContent>
        </Card>

        {/* Recent Activities */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <div>
              <CardTitle>Recent Activities</CardTitle>
              <CardDescription>Latest crew &amp; admin updates</CardDescription>
            </div>
            <Link href="/notifications">
              <Button variant="ghost" size="sm">
                All
              </Button>
            </Link>
          </CardHeader>
          <CardContent className="space-y-4">
            {RECENT_ACTIVITIES.map((act) => (
              <div
                key={act.id}
                className="flex items-start gap-3 rounded-lg border border-border/70 bg-surface-elevated/50 p-3"
              >
                <span
                  className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${toneDot[act.tone]}`}
                />
                <div className="min-w-0 flex-1 space-y-0.5 text-xs">
                  <p className="leading-relaxed text-foreground">
                    <span className="font-semibold">{act.actor}</span>{" "}
                    <span className="text-muted-foreground">{act.action}</span>{" "}
                    <span className="font-medium text-violet-300">
                      {act.target}
                    </span>
                  </p>
                  <p className="text-[11px] text-muted-foreground">{act.time}</p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </section>

      {/* Upcoming Bookings & Pending Actions */}
      <section className="grid gap-6 lg:grid-cols-2">
        {/* Upcoming Bookings */}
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
            {upcomingBookings.map((booking) => (
              <div
                key={booking.id}
                className="flex flex-col justify-between gap-2 rounded-lg border border-border/80 bg-surface-elevated/50 p-3.5 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 space-y-1">
                  <p className="truncate text-sm font-semibold text-foreground">
                    {booking.eventTitle}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {booking.venue} · {booking.eventDate} ({booking.timeSlot})
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Badge
                    variant={
                      booking.status === "Confirmed" ? "success" : "warning"
                    }
                  >
                    {booking.assignedCrewIds.length}/{booking.requiredCrew} Crew
                  </Badge>
                  <Badge
                    variant={
                      booking.status === "Confirmed" ? "purple" : "warning"
                    }
                  >
                    {booking.status}
                  </Badge>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Pending Leave Requests & Salary Payouts */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <div>
              <CardTitle>Pending Approvals &amp; Payouts</CardTitle>
              <CardDescription>
                Leave requests and November salary queue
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
                Leave Requests ({pendingLeaves.length})
              </p>
              {pendingLeaves.map((lv) => (
                <div
                  key={lv.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-border/80 bg-surface-elevated/50 px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">
                      {lv.employeeName}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {lv.leaveType} · {lv.fromDate} ({lv.days}d)
                    </p>
                  </div>
                  <Badge variant="warning">Pending</Badge>
                </div>
              ))}
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Pending Salaries ({pendingSalaries.length})
              </p>
              {pendingSalaries.slice(0, 3).map((sal) => (
                <div
                  key={sal.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-border/80 bg-surface-elevated/50 px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">
                      {sal.employeeName}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {sal.role} · {sal.month}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold text-foreground">
                      {formatINR(sal.netPayable)}
                    </p>
                    <Badge
                      variant={sal.status === "Partial" ? "info" : "warning"}
                    >
                      {sal.status}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
