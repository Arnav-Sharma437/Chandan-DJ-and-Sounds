import { useEffect, useState } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Bell,
  CalendarCheck2,
  CalendarClock,
  CalendarOff,
  ClipboardCheck,
  FileBarChart2,
  Fuel,
  IndianRupee,
  LayoutDashboard,
  LogOut,
  Menu,
  Receipt,
  ScrollText,
  Shirt,
  Wallet,
  X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { assetUrl } from "@/lib/api";
import { Button } from "@/components/ui/Button";

export function EmployeeShell() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const {
    employee,
    currentRulesVersion,
    hasAcceptedLatestRules,
    unreadNotificationCount,
    logout,
  } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const needsRulesAcceptance = Boolean(employee) && !hasAcceptedLatestRules;
  const isRulesPage = pathname === "/employee/rules";
  const isHome = pathname === "/employee";

  useEffect(() => {
    if (needsRulesAcceptance && !isRulesPage) {
      navigate("/employee/rules?required=1", { replace: true });
    }
  }, [needsRulesAcceptance, isRulesPage, navigate]);

  const handleLogout = async () => {
    setLoggingOut(true);
    await logout();
    navigate("/login", { replace: true });
    setLoggingOut(false);
  };

  const navItems = [
    { label: "Home", href: "/employee", icon: LayoutDashboard },
    { label: "Haaziri", href: "/employee/attendance", icon: CalendarCheck2 },
    { label: "Meri Bookings", href: "/employee/bookings", icon: CalendarClock },
    { label: "Salary", href: "/employee/salary", icon: IndianRupee },
    { label: "Advance", href: "/employee/advances", icon: Wallet },
    { label: "Kharcha", href: "/employee/expenses", icon: Receipt },
    { label: "Chutti", href: "/employee/leaves", icon: CalendarOff },
    { label: "Petrol", href: "/employee/petrol", icon: Fuel },
    { label: "Fine", href: "/employee/fines", icon: Shirt },
    { label: "Team Kaam", href: "/employee/tasks", icon: ClipboardCheck },
    { label: "Reports", href: "/employee/reports", icon: FileBarChart2 },
    { label: "Rules", href: "/employee/rules", icon: ScrollText },
  ];

  const isActiveRoute = (href: string) =>
    href === "/employee" ? pathname === "/employee" : pathname.startsWith(href);

  const currentNav = navItems.find((item) => isActiveRoute(item.href));

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-xs lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-border bg-surface transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-border px-4">
          <Link
            to="/employee"
            onClick={() => setSidebarOpen(false)}
            className="flex items-center gap-2.5"
          >
            <img
              src={assetUrl("chandan-logo.jpg")}
              alt="Chandan DJ & Sounds"
              className="h-10 w-12 rounded-lg border border-amber-500/40 bg-black object-contain p-0.5"
            />
            <p className="text-sm font-bold tracking-tight text-foreground">
              Chandan DJ
            </p>
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1.5 text-muted-foreground hover:text-foreground lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActiveRoute(item.href);
            const locked = needsRulesAcceptance && item.href !== "/employee/rules";
            return (
              <Link
                key={item.href}
                to={locked ? "/employee/rules?required=1" : item.href}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? "bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/35"
                    : locked
                      ? "text-muted-foreground/40"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-border p-3 space-y-2.5">
          {employee && (
            <div className="flex items-center gap-2.5 rounded-xl bg-surface-elevated p-2.5">
              {employee.photo_url ? (
                <img
                  src={employee.photo_url}
                  alt={employee.full_name}
                  className="h-9 w-9 rounded-full object-cover ring-1 ring-amber-400/50"
                />
              ) : (
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-amber-500/20 text-xs font-bold text-amber-300">
                  {employee.full_name.slice(0, 2).toUpperCase()}
                </div>
              )}
              <p className="min-w-0 flex-1 truncate text-xs font-semibold text-foreground">
                {employee.full_name}
              </p>
            </div>
          )}

          <Button
            variant="ghost"
            size="sm"
            onClick={handleLogout}
            disabled={loggingOut}
            className="w-full justify-start text-rose-400 hover:bg-rose-500/10"
          >
            <LogOut className="h-4 w-4" />
            {loggingOut ? "Logout ho raha..." : "Logout"}
          </Button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border bg-surface/80 px-4 backdrop-blur-md lg:px-6">
          <div className="flex items-center gap-2.5">
            {isHome ? (
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="rounded-lg p-2 text-muted-foreground hover:text-foreground lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>
            ) : (
              <Link
                to="/employee"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-amber-500/40 bg-surface-elevated px-3 text-xs font-semibold text-amber-300 hover:bg-muted"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Home</span>
              </Link>
            )}
            <Link to="/employee" className={`flex items-center lg:hidden ${!isHome ? "hidden sm:flex" : ""}`}>
              <img
                src={assetUrl("chandan-logo.jpg")}
                alt="Chandan DJ & Sounds"
                className="h-9 w-12 rounded-lg border border-amber-500/35 bg-black object-contain p-0.5"
              />
            </Link>
            <p className="text-sm font-semibold text-foreground truncate">
              {currentNav?.label ?? (pathname.startsWith("/employee/notifications") ? "Alerts" : pathname.startsWith("/employee/profile") ? "Profile" : "Home")}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Link
              to="/employee/notifications"
              className="relative rounded-lg p-2 text-muted-foreground hover:text-foreground"
            >
              <Bell className="h-5 w-5" />
              {unreadNotificationCount > 0 && (
                <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-400 px-1 text-[10px] font-bold text-zinc-950">
                  {unreadNotificationCount}
                </span>
              )}
            </Link>
            {employee && (
              <Link
                to="/employee/profile"
                className="flex items-center gap-2 rounded-full border border-border bg-surface-elevated p-1 pr-2.5 text-xs font-medium text-foreground hover:border-amber-400"
              >
                {employee.photo_url ? (
                  <img
                    src={employee.photo_url}
                    alt={employee.full_name}
                    className="h-7 w-7 rounded-full object-cover"
                  />
                ) : (
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-amber-500/20 text-[11px] font-bold text-amber-300">
                    {employee.full_name.slice(0, 2).toUpperCase()}
                  </span>
                )}
                <span className="hidden md:inline max-w-[110px] truncate">
                  {employee.full_name.split(" ")[0]}
                </span>
              </Link>
            )}
            <Button
              variant="secondary"
              size="sm"
              onClick={handleLogout}
              disabled={loggingOut}
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Logout</span>
            </Button>
          </div>
        </header>

        <main className="flex-1 overflow-x-hidden p-3.5 sm:p-4 lg:p-6">
          {needsRulesAcceptance && !isRulesPage ? (
            <div className="mx-auto max-w-lg rounded-2xl border border-amber-500/35 bg-amber-500/10 p-6 text-center space-y-3">
              <ScrollText className="mx-auto h-8 w-8 text-amber-400" />
              <h2 className="text-base font-semibold text-foreground">
                Pehle Rules Sign Karo (v{currentRulesVersion})
              </h2>
              <Link to="/employee/rules?required=1">
                <Button size="sm">Rules Kholo</Button>
              </Link>
            </div>
          ) : (
            <Outlet />
          )}
        </main>
      </div>
    </div>
  );
}
