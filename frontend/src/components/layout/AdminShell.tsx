import { useState } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  BarChart3,
  Bell,
  BookOpen,
  CalendarCheck,
  CalendarCheck2,
  CalendarClock,
  ClipboardCheck,
  FileText,
  Fuel,
  HandCoins,
  IndianRupee,
  LayoutDashboard,
  LogOut,
  Menu,
  Receipt,
  Settings,
  ShieldAlert,
  UserCheck,
  Users,
  Wrench,
  X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { assetUrl } from "@/lib/api";
import { cn } from "@/lib/cn";

const NAV_GROUPS = [
  {
    title: "Overview",
    items: [
      { label: "Dashboard", href: "/admin", icon: LayoutDashboard },
      { label: "Employees", href: "/employees", icon: Users },
      { label: "Attendance", href: "/attendance", icon: UserCheck },
    ],
  },
  {
    title: "Events & Dispatch",
    items: [
      { label: "Bookings", href: "/bookings", icon: CalendarClock },
      { label: "Assign Bookings", href: "/assign-bookings", icon: ClipboardCheck },
      { label: "Off-Season Tasks", href: "/off-season-tasks", icon: Wrench },
    ],
  },
  {
    title: "Payroll & Allowances",
    items: [
      { label: "Advance Payments", href: "/advance-payments", icon: HandCoins },
      { label: "Salary & Payments", href: "/salary-payments", icon: IndianRupee },
      { label: "Petrol Allowance", href: "/petrol-allowance", icon: Fuel },
      { label: "Expenses", href: "/expenses", icon: Receipt },
      { label: "Daily Book", href: "/daily-book", icon: BookOpen },
    ],
  },
  {
    title: "HR & Compliance",
    items: [
      { label: "Leave Management", href: "/leave-management", icon: CalendarCheck },
      { label: "Uniform & Fine", href: "/uniform-fine", icon: ShieldAlert },
      { label: "Rules & Regulations", href: "/rules-regulations", icon: FileText },
    ],
  },
  {
    title: "Insights & System",
    items: [
      { label: "Reports", href: "/reports", icon: BarChart3 },
      { label: "Notifications", href: "/notifications", icon: Bell },
      { label: "Settings", href: "/settings", icon: Settings },
    ],
  },
];

export function AdminShell() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user, unreadNotificationCount, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const handleLogout = async () => {
    setSigningOut(true);
    await logout();
    navigate("/login", { replace: true });
    setSigningOut(false);
  };

  const currentNav = NAV_GROUPS.flatMap((g) => g.items).find((item) =>
    item.href === "/admin" ? pathname === "/admin" : pathname.startsWith(item.href)
  );

  const sidebarContent = (
    <div className="flex h-full flex-col bg-sidebar text-foreground">
      <div className="flex h-16 items-center justify-between border-b border-border px-4">
        <Link
          to="/admin"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-3"
        >
          <img
            src={assetUrl("chandan-logo.jpg")}
            alt="Chandan DJ & Sounds"
            className="h-10 w-12 rounded-lg border border-amber-500/40 bg-black object-contain p-0.5"
          />
          <div className="min-w-0">
            <p className="truncate text-sm font-bold tracking-tight text-foreground">
              Chandan DJ &amp; Sounds
            </p>
            <p className="truncate text-[11px] font-medium text-amber-400">
              Staff Management
            </p>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {NAV_GROUPS.map((group) => (
          <div key={group.title} className="space-y-1">
            <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/80">
              {group.title}
            </p>
            {group.items.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.href === "/admin"
                  ? pathname === "/admin"
                  : pathname.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  to={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    "flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors",
                    isActive
                      ? "bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/35"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="border-t border-border p-3 space-y-2">
        <div className="flex items-center gap-2.5 rounded-xl bg-surface-elevated p-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-amber-500/20 text-xs font-bold text-amber-300">
            {(user?.name ?? "AD").slice(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-foreground">
              {user?.name ?? "Admin"}
            </p>
            <p className="truncate text-[11px] text-muted-foreground">
              System Administrator
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          disabled={signingOut}
          className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-rose-400 hover:bg-rose-500/10 cursor-pointer"
        >
          <LogOut className="h-4 w-4" />
          {signingOut ? "Signing out..." : "Sign Out"}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen w-full">
      <aside className="hidden w-64 shrink-0 border-r border-border lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 h-full w-72 max-w-[85vw] border-r border-border shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between border-b border-border bg-background/85 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-amber-500/35 bg-surface text-foreground lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <Link to="/admin" className="flex items-center lg:hidden">
              <img
                src={assetUrl("chandan-logo.jpg")}
                alt="Chandan DJ & Sounds"
                className="h-9 w-12 rounded-lg border border-amber-500/35 bg-black object-contain p-0.5"
              />
            </Link>
            <div className="hidden lg:block">
              <p className="text-sm font-semibold text-foreground">
                {currentNav?.label ?? "Admin Portal"}
              </p>
              <p className="text-xs text-muted-foreground">
                Chandan DJ &amp; Sounds — Operations &amp; Crew HRM
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              to="/notifications"
              className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface text-muted-foreground hover:text-foreground"
            >
              <Bell className="h-4 w-4" />
              {unreadNotificationCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-amber-400 text-[10px] font-bold text-zinc-950">
                  {unreadNotificationCount}
                </span>
              )}
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              disabled={signingOut}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-medium text-muted-foreground hover:border-rose-400/50 hover:text-rose-300 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </header>

        <main className="flex-1 overflow-x-hidden px-3.5 py-4 pb-24 sm:px-6 lg:px-8 lg:py-6 lg:pb-8">
          <div className="mx-auto w-full max-w-7xl">
            <Outlet />
          </div>
        </main>

        <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/90 backdrop-blur-lg lg:hidden">
          <div className="grid h-16 grid-cols-5 items-center px-1">
            {[
              { label: "Home", href: "/admin", icon: LayoutDashboard },
              { label: "Accounts", href: "/salary-payments", icon: IndianRupee },
              { label: "Attendance", href: "/attendance", icon: CalendarCheck2 },
              { label: "Bookings", href: "/bookings", icon: CalendarClock },
            ].map((tab) => {
              const Icon = tab.icon;
              const active =
                tab.href === "/admin"
                  ? pathname === "/admin"
                  : pathname.startsWith(tab.href);
              return (
                <Link
                  key={tab.href}
                  to={tab.href}
                  className={cn(
                    "flex flex-col items-center justify-center gap-1 py-1 text-[11px] font-medium",
                    active ? "text-amber-300" : "text-muted-foreground"
                  )}
                >
                  <Icon className="h-5 w-5" />
                  <span className="truncate">{tab.label}</span>
                </Link>
              );
            })}
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="flex flex-col items-center justify-center gap-1 py-1 text-[11px] font-medium text-muted-foreground"
            >
              <Menu className="h-5 w-5" />
              <span>More</span>
            </button>
          </div>
        </nav>
      </div>
    </div>
  );
}
