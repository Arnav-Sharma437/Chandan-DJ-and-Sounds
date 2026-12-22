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
import { apiRequest, assetUrl } from "@/lib/api";
import { formatINR } from "@/lib/format";
import { Badge, Button, CardContent, CardHeader, CardTitle } from "@/components/ui";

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
    <div className="mx-auto max-w-4xl space-y-4">
      {/* Top glossy gold wave hero banner */}
      <div className="relative overflow-hidden rounded-3xl border border-yellow-400/40 bg-gradient-to-b from-[#0b111a] via-[#07090e] to-black px-4 pt-3 pb-4">
        <div className="flex flex-col items-center justify-center">
          <img
            src={assetUrl("chandan-logo.jpg")}
            alt="Chandan DJ & Sounds"
            className="h-14 w-auto object-contain sm:h-16"
          />
        </div>
        <div className="dj-gold-line mt-2.5 w-full rounded-full" />

        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2.5">
          <h1 className="text-xl font-extrabold tracking-tight text-white sm:text-2xl">
            Admin Home
          </h1>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void load()}
              disabled={loading}
              className="dj-pill inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-xs font-bold text-white cursor-pointer"
            >
              <RefreshCw className={`h-4 w-4 stroke-[2.4] text-yellow-400 ${loading ? "animate-spin" : ""}`} />
              <span>Refresh</span>
            </button>
            <Link
              to="/bookings"
              className="dj-gold-btn inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-xs font-extrabold"
            >
              <CalendarClock className="h-4 w-4 stroke-[2.4]" />
              <span>Bookings &amp; Crew</span>
            </Link>
          </div>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-rose-500/50 bg-rose-500/10 p-3.5 text-sm text-rose-300">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      {loading || !data ? (
        <div className="dj-card flex items-center justify-center rounded-2xl py-20 text-sm font-medium text-yellow-200/80">
          Load ho raha hai...
        </div>
      ) : (
        <>
          {/* 4-column glossy gold grid matching mockup */}
          <section className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 lg:grid-cols-6">
            {MODULE_TILES.map((tile) => {
              const Icon = tile.icon;
              return (
                <Link
                  key={tile.href}
                  to={tile.href}
                  className="dj-card flex flex-col items-center justify-center gap-2 rounded-2xl px-2 py-4 text-center"
                >
                  <Icon className="h-8 w-8 stroke-[2.3] text-yellow-400 drop-shadow-[0_0_8px_rgba(250,204,21,0.45)]" />
                  <span className="text-xs font-bold tracking-wide text-white">
                    {tile.label}
                  </span>
                </Link>
              );
            })}
          </section>

          {/* Glossy full-width pill action rows */}
          <section className="space-y-2.5">
            <Link
              to="/bookings"
              className="dj-pill flex items-center justify-between rounded-2xl px-4 py-3.5"
            >
              <div className="flex items-center gap-3.5">
                <CalendarClock className="h-7 w-7 stroke-[2.3] text-yellow-400 drop-shadow-[0_0_8px_rgba(250,204,21,0.45)]" />
                <span className="border-l border-yellow-400/40 pl-3.5 text-sm font-extrabold text-white sm:text-base">
                  Bookings &amp; Crew
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="rounded-full bg-yellow-400 px-2.5 py-0.5 text-xs font-extrabold text-zinc-950">
                  {data.upcoming_bookings.length}
                </span>
                <ChevronRight className="h-5 w-5 stroke-[2.8] text-yellow-400" />
              </div>
            </Link>

            <Link
              to="/rules-regulations"
              className="dj-pill flex items-center justify-between rounded-2xl px-4 py-3.5"
            >
              <div className="flex items-center gap-3.5">
                <ScrollText className="h-7 w-7 stroke-[2.3] text-yellow-400 drop-shadow-[0_0_8px_rgba(250,204,21,0.45)]" />
                <span className="border-l border-yellow-400/40 pl-3.5 text-sm font-extrabold text-white sm:text-base">
                  Rules
                </span>
              </div>
              <ChevronRight className="h-5 w-5 stroke-[2.8] text-yellow-400" />
            </Link>
          </section>

          {/* 4 Bold KPI cards with gold / green / red glowing borders */}
          <section className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <Link
              to="/employees"
              className="dj-card flex flex-col items-center justify-center rounded-2xl px-2 py-4 text-center"
            >
              <Users className="h-8 w-8 stroke-[2.3] text-yellow-400 drop-shadow-[0_0_8px_rgba(250,204,21,0.45)]" />
              <p className="mt-1.5 text-xs font-semibold text-zinc-200">Total Staff</p>
              <p className="mt-0.5 text-3xl font-extrabold text-white">{data.total_employees}</p>
            </Link>

            <Link
              to="/attendance"
              className="dj-card-green flex flex-col items-center justify-center rounded-2xl px-2 py-4 text-center"
            >
              <UserCheck className="h-8 w-8 stroke-[2.4] text-emerald-400 drop-shadow-[0_0_8px_rgba(52,211,153,0.5)]" />
              <p className="mt-1.5 text-xs font-semibold text-emerald-300">Aaj Present</p>
              <p className="mt-0.5 text-3xl font-extrabold text-white">{data.present_today}</p>
            </Link>

            <Link
              to="/attendance"
              className="dj-card-red flex flex-col items-center justify-center rounded-2xl px-2 py-4 text-center"
            >
              <UserX className="h-8 w-8 stroke-[2.4] text-rose-400 drop-shadow-[0_0_8px_rgba(251,113,133,0.5)]" />
              <p className="mt-1.5 text-xs font-semibold text-rose-300">Aaj Absent</p>
              <p className="mt-0.5 text-3xl font-extrabold text-white">{data.absent_today}</p>
            </Link>

            <Link
              to="/bookings"
              className="dj-card flex flex-col items-center justify-center rounded-2xl px-2 py-4 text-center"
            >
              <CalendarCheck className="h-8 w-8 stroke-[2.3] text-yellow-400 drop-shadow-[0_0_8px_rgba(250,204,21,0.45)]" />
              <p className="mt-1.5 text-xs font-semibold text-zinc-200">Bookings</p>
              <p className="mt-0.5 text-3xl font-extrabold text-white">{data.upcoming_bookings.length}</p>
            </Link>
          </section>

          {/* Quick Add section with glowing gold rule */}
          <section className="space-y-3">
            <div className="flex items-center gap-3">
              <h2 className="shrink-0 text-sm font-extrabold tracking-wide text-white">
                Jaldi Add Karo
              </h2>
              <div className="dj-gold-line flex-1 rounded-full" />
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <Link to="/bookings" className="dj-card flex flex-col items-center justify-center gap-2 rounded-2xl p-3.5 text-center">
                <CalendarPlus className="h-7 w-7 stroke-[2.3] text-yellow-400" />
                <span className="text-xs font-bold text-white">Add Booking</span>
              </Link>
              <Link to="/employees" className="dj-card flex flex-col items-center justify-center gap-2 rounded-2xl p-3.5 text-center">
                <UserPlus className="h-7 w-7 stroke-[2.3] text-yellow-400" />
                <span className="text-xs font-bold text-white">Add Staff</span>
              </Link>
              <Link to="/off-season-tasks" className="dj-card flex flex-col items-center justify-center gap-2 rounded-2xl p-3.5 text-center">
                <ClipboardCheck className="h-7 w-7 stroke-[2.3] text-yellow-400" />
                <span className="text-xs font-bold text-white">Add Kaam</span>
              </Link>
              <Link to="/daily-book" className="dj-card flex flex-col items-center justify-center gap-2 rounded-2xl p-3.5 text-center">
                <BookOpen className="h-7 w-7 stroke-[2.3] text-yellow-400" />
                <span className="text-xs font-bold text-white">Daily Book</span>
              </Link>
            </div>
          </section>

          {/* 7-day Haaziri & Pending Kaam */}
          <section className="grid gap-4 lg:grid-cols-2">
            <div className="dj-card rounded-2xl">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-extrabold text-white">7 Din ki Haaziri</CardTitle>
                <Link to="/attendance">
                  <Button variant="ghost" size="sm" className="text-yellow-400 hover:text-yellow-300">
                    Dekho <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </Link>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-7 gap-2 pt-1">
                  {data.weekly_overview.map((item, idx) => {
                    const total = item.present + item.absent;
                    const pct = total > 0 ? Math.round((item.present / total) * 100) : 0;
                    return (
                      <div key={`${item.day}-${idx}`} className="flex flex-col items-center gap-1.5">
                        <div className="flex h-24 w-full max-w-[36px] flex-col justify-end overflow-hidden rounded-lg border border-yellow-400/40 bg-black/60 p-1">
                          <div className="w-full rounded bg-gradient-to-t from-amber-500 to-yellow-300" style={{ height: `${pct}%` }} />
                        </div>
                        <p className="text-[11px] font-bold text-white">{item.day}</p>
                        <p className="text-[10px] text-zinc-400">{item.present}/{total}</p>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </div>

            <div className="dj-card rounded-2xl">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-extrabold text-white">Pending Kaam ({data.pending_leaves.length})</CardTitle>
                <Link to="/salary-payments">
                  <Button variant="ghost" size="sm" className="text-yellow-400 hover:text-yellow-300">
                    Salary <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </Link>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {data.pending_leaves.length === 0 && data.pending_salaries.length === 0 ? (
                  <p className="text-xs font-medium text-emerald-300">Sab clear hai.</p>
                ) : (
                  <>
                    {data.pending_leaves.map((lv) => (
                      <Link key={lv.id} to="/leave-management" className="flex items-center justify-between rounded-xl border border-yellow-400/40 bg-black/50 p-3 text-xs">
                        <div>
                          <p className="font-bold text-white">{lv.employee?.full_name ?? "Staff"} — {lv.leave_type}</p>
                          <p className="text-zinc-400">{lv.from_date} ({lv.days_count} din)</p>
                        </div>
                        <Badge variant="warning">Chutti</Badge>
                      </Link>
                    ))}
                    {data.pending_salaries.map((sal) => (
                      <Link key={sal.id} to="/salary-payments" className="flex items-center justify-between rounded-xl border border-rose-500/45 bg-black/50 p-3 text-xs">
                        <div>
                          <p className="font-bold text-white">{sal.employee?.full_name ?? "Staff"} — {sal.salary_month.slice(0, 7)}</p>
                          <p className="text-zinc-400">Baki: {formatINR(Number(sal.pending_amount))}</p>
                        </div>
                        <Badge variant="danger">{sal.status}</Badge>
                      </Link>
                    ))}
                  </>
                )}
              </CardContent>
            </div>
          </section>

          <div className="dj-gold-line w-full rounded-full opacity-70" />
        </>
      )}
    </div>
  );
}
