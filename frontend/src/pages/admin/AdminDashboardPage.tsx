import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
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
import { apiRequest } from "@/lib/api";
import { formatINR } from "@/lib/format";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui";

interface DashboardResponse {
  total_employees: number;
  active_employees: number;
  present_today: number;
  absent_today: number;
  upcoming_bookings: Array<{ id: string; event_title: string; event_date: string }>;
  pending_leaves: Array<{
    id: string;
    leave_type: string;
    from_date: string;
    days_count: number;
    employee: { full_name: string } | null;
  }>;
  pending_salaries: Array<{
    id: string;
    salary_month: string;
    pending_amount: number;
    status: string;
    employee: { full_name: string } | null;
  }>;
  pending_salary_total: number;
  weekly_overview: Array<{ day: string; present: number; absent: number }>;
}

const MODULE_TILES = [
  { label: "Haaziri", href: "/attendance", icon: CalendarCheck },
  { label: "Salary", href: "/salary-payments", icon: IndianRupee },
  { label: "Advance", href: "/advance-payments", icon: HandCoins },
  { label: "Petrol", href: "/petrol-allowance", icon: Fuel },
  { label: "Kharcha", href: "/expenses", icon: Receipt },
  { label: "Chutti", href: "/leave-management", icon: CalendarClock },
  { label: "Team Kaam", href: "/off-season-tasks", icon: Wrench },
  { label: "Staff", href: "/employees", icon: Users },
  { label: "Fine", href: "/uniform-fine", icon: ShieldAlert },
  { label: "Daily Book", href: "/daily-book", icon: BookOpen },
  { label: "Reports", href: "/reports", icon: BarChart3 },
  { label: "Settings", href: "/settings", icon: Settings },
];

export function AdminDashboardPage() {
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await apiRequest<DashboardResponse>("/api/admin/dashboard"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Data load nahi hua.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-bold tracking-tight text-white">Home</h1>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void load()}
            disabled={loading}
            className="rounded-full"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Link to="/bookings">
            <Button size="sm" className="rounded-full">
              <CalendarClock className="h-3.5 w-3.5" />
              Bookings &amp; Crew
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
          Load ho raha hai...
        </div>
      ) : (
        <>
          <section className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 lg:grid-cols-6">
            {MODULE_TILES.map((tile) => {
              const Icon = tile.icon;
              return (
                <Link
                  key={tile.href}
                  to={tile.href}
                  className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-amber-500/35 bg-surface/95 p-3 text-center transition-all hover:border-amber-400 hover:bg-surface-elevated"
                >
                  <Icon className="h-6 w-6 text-amber-400" />
                  <span className="text-xs font-medium text-white">{tile.label}</span>
                </Link>
              );
            })}
          </section>

          <section className="space-y-2.5">
            <Link
              to="/bookings"
              className="flex items-center justify-between rounded-2xl border border-amber-500/45 bg-surface/95 px-4 py-3 hover:border-amber-400"
            >
              <div className="flex items-center gap-3">
                <CalendarClock className="h-5 w-5 text-amber-400" />
                <span className="border-l border-amber-500/25 pl-3 text-sm font-semibold text-white">
                  Bookings &amp; Crew
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="purple">{data.upcoming_bookings.length}</Badge>
                <ChevronRight className="h-4 w-4 text-amber-400" />
              </div>
            </Link>
            <Link
              to="/rules-regulations"
              className="flex items-center justify-between rounded-2xl border border-amber-500/35 bg-surface/95 px-4 py-3 hover:border-amber-400"
            >
              <div className="flex items-center gap-3">
                <ScrollText className="h-5 w-5 text-amber-400" />
                <span className="border-l border-amber-500/25 pl-3 text-sm font-semibold text-white">
                  Rules
                </span>
              </div>
              <ChevronRight className="h-4 w-4 text-amber-400" />
            </Link>
          </section>

          <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Link
              to="/employees"
              className="flex flex-col items-center justify-center rounded-2xl border border-amber-500/40 bg-surface/95 p-4 text-center"
            >
              <Users className="h-6 w-6 text-amber-400" />
              <p className="mt-1.5 text-xs text-muted-foreground">Total Staff</p>
              <p className="mt-0.5 text-2xl font-bold text-white">{data.total_employees}</p>
            </Link>
            <Link
              to="/attendance"
              className="flex flex-col items-center justify-center rounded-2xl border border-emerald-500/50 bg-emerald-500/5 p-4 text-center"
            >
              <UserCheck className="h-6 w-6 text-emerald-400" />
              <p className="mt-1.5 text-xs text-emerald-300">Aaj Present</p>
              <p className="mt-0.5 text-2xl font-bold text-white">{data.present_today}</p>
            </Link>
            <Link
              to="/attendance"
              className="flex flex-col items-center justify-center rounded-2xl border border-rose-500/50 bg-rose-500/5 p-4 text-center"
            >
              <UserX className="h-6 w-6 text-rose-400" />
              <p className="mt-1.5 text-xs text-rose-300">Aaj Absent</p>
              <p className="mt-0.5 text-2xl font-bold text-white">{data.absent_today}</p>
            </Link>
            <Link
              to="/bookings"
              className="flex flex-col items-center justify-center rounded-2xl border border-amber-500/40 bg-surface/95 p-4 text-center"
            >
              <CalendarCheck className="h-6 w-6 text-amber-400" />
              <p className="mt-1.5 text-xs text-muted-foreground">Bookings</p>
              <p className="mt-0.5 text-2xl font-bold text-white">{data.upcoming_bookings.length}</p>
            </Link>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-sm font-bold text-white">Jaldi Add Karo</h2>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <Link to="/bookings" className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-amber-500/40 bg-surface/95 p-3.5 text-center">
                <CalendarPlus className="h-5 w-5 text-amber-400" />
                <span className="text-xs font-medium text-white">Add Booking</span>
              </Link>
              <Link to="/employees" className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-amber-500/40 bg-surface/95 p-3.5 text-center">
                <UserPlus className="h-5 w-5 text-amber-400" />
                <span className="text-xs font-medium text-white">Add Staff</span>
              </Link>
              <Link to="/off-season-tasks" className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-amber-500/40 bg-surface/95 p-3.5 text-center">
                <ClipboardCheck className="h-5 w-5 text-amber-400" />
                <span className="text-xs font-medium text-white">Add Kaam</span>
              </Link>
              <Link to="/daily-book" className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-amber-500/40 bg-surface/95 p-3.5 text-center">
                <BookOpen className="h-5 w-5 text-amber-400" />
                <span className="text-xs font-medium text-white">Daily Book</span>
              </Link>
            </div>
          </section>

          <section className="grid gap-5 lg:grid-cols-2">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>7 Din ki Haaziri</CardTitle>
                <Link to="/attendance">
                  <Button variant="ghost" size="sm">
                    Dekho <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </Link>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-7 gap-2 pt-2">
                  {data.weekly_overview.map((item, idx) => {
                    const total = item.present + item.absent;
                    const pct = total > 0 ? Math.round((item.present / total) * 100) : 0;
                    return (
                      <div key={`${item.day}-${idx}`} className="flex flex-col items-center gap-2">
                        <div className="flex h-28 w-full max-w-[38px] flex-col justify-end overflow-hidden rounded-lg border border-amber-500/30 bg-surface-elevated p-1">
                          <div className="w-full rounded bg-gradient-to-t from-amber-500 to-yellow-300" style={{ height: `${pct}%` }} />
                        </div>
                        <p className="text-xs font-semibold text-white">{item.day}</p>
                        <p className="text-[11px] text-muted-foreground">{item.present}/{total}</p>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>Pending Kaam ({data.pending_leaves.length})</CardTitle>
                <Link to="/salary-payments">
                  <Button variant="ghost" size="sm">
                    Salary <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </Link>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {data.pending_leaves.length === 0 && data.pending_salaries.length === 0 ? (
                  <p className="text-xs text-muted-foreground">Sab clear hai.</p>
                ) : (
                  <>
                    {data.pending_leaves.map((lv) => (
                      <Link key={lv.id} to="/leave-management" className="flex items-center justify-between rounded-lg border border-amber-500/25 bg-surface-elevated p-3 text-xs">
                        <div>
                          <p className="font-semibold text-white">{lv.employee?.full_name ?? "Staff"} — {lv.leave_type}</p>
                          <p className="text-muted-foreground">{lv.from_date} ({lv.days_count} din)</p>
                        </div>
                        <Badge variant="warning">Chutti</Badge>
                      </Link>
                    ))}
                    {data.pending_salaries.map((sal) => (
                      <Link key={sal.id} to="/salary-payments" className="flex items-center justify-between rounded-lg border border-rose-500/30 bg-surface-elevated p-3 text-xs">
                        <div>
                          <p className="font-semibold text-white">{sal.employee?.full_name ?? "Staff"} — {sal.salary_month.slice(0, 7)}</p>
                          <p className="text-muted-foreground">Baki: {formatINR(Number(sal.pending_amount))}</p>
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
