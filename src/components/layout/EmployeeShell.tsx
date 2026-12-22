"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  AlertTriangle,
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
import { createClient } from "@/lib/supabase/client";
import {
  fetchEmployeePortalContext,
  type EmployeePortalContext,
} from "@/lib/supabase/employee";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { NotificationAlertListener } from "@/components/notifications/NotificationAlertListener";

interface EmployeePortalState {
  context: EmployeePortalContext | null;
  loading: boolean;
  error: string | null;
  refreshContext: () => Promise<void>;
}

const EmployeeContext = createContext<EmployeePortalState>({
  context: null,
  loading: true,
  error: null,
  refreshContext: async () => {},
});

export function useEmployeePortal() {
  return useContext(EmployeeContext);
}

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
}

export function EmployeeShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [context, setContext] = useState<EmployeePortalContext | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadContext = useCallback(async () => {
    try {
      const data = await fetchEmployeePortalContext();
      setContext(data);
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load employee profile."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const supabase = createClient();

    fetchEmployeePortalContext()
      .then((data) => {
        if (!cancelled) {
          setContext(data);
          setError(null);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        const msg =
          err instanceof Error
            ? err.message
            : "Failed to load employee profile.";
        if (msg.toLowerCase().includes("session expired")) {
          router.replace("/login");
          return;
        }
        setError(msg);
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") {
        router.replace("/login");
      } else if (event === "TOKEN_REFRESHED") {
        void loadContext();
      }
    });

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, [loadContext, router]);

  // Enforce mandatory Rules Acceptance Gate
  const needsRulesAcceptance =
    Boolean(context) && !context?.hasAcceptedLatestRules;
  const isRulesPage = pathname === "/employee/rules";

  useEffect(() => {
    if (!loading && needsRulesAcceptance && !isRulesPage) {
      router.replace("/employee/rules?required=1");
    }
  }, [loading, needsRulesAcceptance, isRulesPage, router]);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      router.replace("/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  };

  const unreadCount = context?.unreadNotificationCount ?? 0;

  const navItems: NavItem[] = [
    { label: "Dashboard", href: "/employee", icon: LayoutDashboard },
    { label: "Attendance", href: "/employee/attendance", icon: CalendarCheck2 },
    { label: "My Bookings", href: "/employee/bookings", icon: CalendarClock },
    {
      label: "Salary & Payments",
      href: "/employee/salary",
      icon: IndianRupee,
    },
    { label: "My Advances", href: "/employee/advances", icon: Wallet },
    { label: "Expenses", href: "/employee/expenses", icon: Receipt },
    { label: "My Leaves", href: "/employee/leaves", icon: CalendarOff },
    { label: "Petrol Allowance", href: "/employee/petrol", icon: Fuel },
    { label: "Uniform Fines", href: "/employee/fines", icon: Shirt },
    { label: "My Tasks", href: "/employee/tasks", icon: ClipboardCheck },
    {
      label: "Notifications",
      href: "/employee/notifications",
      icon: Bell,
      badge: unreadCount > 0 ? unreadCount : undefined,
    },
    { label: "My Reports", href: "/employee/reports", icon: FileBarChart2 },
    { label: "Rules & Agreement", href: "/employee/rules", icon: ScrollText },
  ];

  const isActiveRoute = (href: string) => {
    if (href === "/employee") return pathname === "/employee";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <EmployeeContext.Provider
      value={{
        context,
        loading,
        error,
        refreshContext: loadContext,
      }}
    >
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
              href="/employee"
              onClick={() => setSidebarOpen(false)}
              className="flex items-center gap-2.5"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/chandan-logo.jpg"
                alt="Chandan DJ & Sounds"
                className="h-10 w-12 rounded-lg border border-amber-500/40 bg-black object-contain p-0.5"
              />
              <div className="leading-tight">
                <p className="text-sm font-bold tracking-tight text-foreground">
                  Chandan DJ &amp; Sounds
                </p>
                <p className="text-[11px] font-medium text-amber-400">
                  Employee Portal
                </p>
              </div>
            </Link>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="rounded-lg p-1.5 text-muted-foreground hover:bg-surface-hover hover:text-foreground lg:hidden"
              aria-label="Close navigation"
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
                  href={locked ? "/employee/rules?required=1" : item.href}
                  onClick={() => setSidebarOpen(false)}
                  className={`flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                    active
                      ? "bg-brand/15 text-brand-light ring-1 ring-brand/30"
                      : locked
                      ? "text-muted-foreground/50 hover:bg-surface-hover/50"
                      : "text-muted-foreground hover:bg-surface-hover hover:text-foreground"
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon
                      className={`h-4 w-4 ${
                        active ? "text-brand-light" : "text-muted-foreground"
                      }`}
                    />
                    <span>{item.label}</span>
                  </span>
                  {item.badge !== undefined && (
                    <span className="rounded-full bg-brand px-2 py-0.5 text-[11px] font-semibold text-white">
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>

          <div className="border-t border-border p-3 space-y-2.5">
            {context?.employee && (
              <div className="flex items-center gap-2.5 rounded-xl bg-surface-elevated p-2.5">
                {context.employee.signed_photo_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={context.employee.signed_photo_url}
                    alt={context.employee.full_name}
                    className="h-9 w-9 rounded-full object-cover ring-1 ring-border"
                  />
                ) : (
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-brand/20 text-xs font-bold text-brand-light">
                    {context.employee.full_name.slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-foreground">
                    {context.employee.full_name}
                  </p>
                  <p className="truncate text-[11px] text-muted-foreground">
                    {context.employee.employee_type}
                  </p>
                </div>
              </div>
            )}

            <Button
              variant="ghost"
              size="sm"
              onClick={handleLogout}
              disabled={loggingOut}
              className="w-full justify-start text-rose-700 hover:bg-rose-50 hover:text-rose-800"
            >
              <LogOut className="h-4 w-4" />
              {loggingOut ? "Signing out..." : "Logout"}
            </Button>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border bg-surface/80 px-4 backdrop-blur-md lg:px-6">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="rounded-lg p-2 text-muted-foreground hover:bg-surface-hover hover:text-foreground lg:hidden"
                aria-label="Open navigation"
              >
                <Menu className="h-5 w-5" />
              </button>
              <Link href="/employee" className="flex items-center lg:hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/chandan-logo.jpg"
                  alt="Chandan DJ & Sounds"
                  className="h-9 w-12 rounded-lg border border-amber-500/35 bg-black object-contain p-0.5"
                />
              </Link>
              <div className="hidden lg:flex items-center gap-2">
                <Badge variant="purple">Employee Portal</Badge>
                {context?.employee && (
                  <span className="text-xs text-muted-foreground">
                    {context.employee.employee_type}
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Link
                href="/employee/notifications"
                className="relative rounded-lg p-2 text-muted-foreground hover:bg-surface-hover hover:text-foreground"
                aria-label="Notifications"
              >
                <Bell className="h-5 w-5" />
                {unreadCount > 0 && (
                  <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand px-1 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </Link>
              {context?.employee && (
                <Link
                  href="/employee/profile"
                  title="My Profile"
                  className="flex items-center gap-2 rounded-full border border-border bg-surface-elevated p-1 pr-2.5 text-xs font-medium text-foreground transition-colors hover:border-brand/50 hover:bg-surface-hover"
                >
                  {context.employee.signed_photo_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={context.employee.signed_photo_url}
                      alt={context.employee.full_name}
                      className="h-7 w-7 rounded-full object-cover"
                    />
                  ) : (
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand/20 text-[11px] font-bold text-brand-light">
                      {context.employee.full_name.slice(0, 2).toUpperCase()}
                    </span>
                  )}
                  <span className="hidden md:inline max-w-[110px] truncate">
                    {context.employee.full_name.split(" ")[0]}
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
                <span className="hidden sm:inline">
                  {loggingOut ? "Signing out..." : "Logout"}
                </span>
              </Button>
            </div>
          </header>

          <main className="flex-1 overflow-x-hidden p-3.5 pb-24 sm:p-4 lg:p-6 lg:pb-6">
            {loading ? (
              <div className="flex min-h-[50vh] items-center justify-center">
                <div className="text-center space-y-2">
                  <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-brand border-t-transparent" />
                  <p className="text-sm text-muted-foreground">
                    Loading your employee portal...
                  </p>
                </div>
              </div>
            ) : error ? (
              <div className="mx-auto max-w-lg rounded-2xl border border-rose-500/30 bg-rose-500/10 p-6 text-center space-y-3">
                <AlertTriangle className="mx-auto h-8 w-8 text-rose-400" />
                <h2 className="text-base font-semibold text-foreground">
                  Unable to load Employee Account
                </h2>
                <p className="text-sm text-rose-700">{error}</p>
                <div className="flex justify-center gap-2">
                  <Button variant="secondary" size="sm" onClick={loadContext}>
                    Retry
                  </Button>
                  <Button variant="danger" size="sm" onClick={handleLogout}>
                    Sign Out
                  </Button>
                </div>
              </div>
            ) : needsRulesAcceptance && !isRulesPage ? (
              <div className="mx-auto max-w-lg rounded-2xl border border-amber-500/30 bg-amber-500/10 p-6 text-center space-y-3">
                <ScrollText className="mx-auto h-8 w-8 text-amber-400" />
                <h2 className="text-base font-semibold text-foreground">
                  Rules Acceptance Required (v{context?.currentRulesVersion})
                </h2>
                <p className="text-sm text-amber-800">
                  Please read and digitally sign the latest company rules before
                  accessing your dashboard.
                </p>
                <Link href="/employee/rules?required=1">
                  <Button size="sm">Go to Rules &amp; Agreement</Button>
                </Link>
              </div>
            ) : (
              children
            )}
          </main>

          {context?.userId && (
            <NotificationAlertListener
              recipientProfileId={context.userId}
              notificationsHref="/employee/notifications"
              onNewNotification={() => void loadContext()}
            />
          )}

          {/* Native Mobile App Bottom Navigation */}
          <nav
            aria-label="Employee mobile navigation"
            className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/90 backdrop-blur-lg pb-[env(safe-area-inset-bottom)] lg:hidden"
          >
            <div className="grid h-16 grid-cols-5 items-center px-1">
              {[
                { label: "Home", href: "/employee", icon: LayoutDashboard },
                {
                  label: "Attendance",
                  href: "/employee/attendance",
                  icon: CalendarCheck2,
                },
                {
                  label: "Work Logs",
                  href: "/employee/tasks",
                  icon: ClipboardCheck,
                },
                {
                  label: "Salary",
                  href: "/employee/salary",
                  icon: IndianRupee,
                },
              ].map((tab) => {
                const Icon = tab.icon;
                const active = isActiveRoute(tab.href);
                const locked =
                  needsRulesAcceptance && tab.href !== "/employee/rules";
                return (
                  <Link
                    key={tab.href}
                    href={locked ? "/employee/rules?required=1" : tab.href}
                    className={`flex flex-col items-center justify-center gap-1 py-1.5 text-[11px] font-medium transition-transform active:scale-95 ${
                      active
                        ? "text-violet-700 font-semibold"
                        : locked
                        ? "text-muted-foreground/40"
                        : "text-muted-foreground"
                    }`}
                  >
                    <Icon
                      className={`h-5 w-5 ${
                        active ? "text-violet-700" : "text-muted-foreground"
                      }`}
                    />
                    <span className="truncate">{tab.label}</span>
                  </Link>
                );
              })}
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="relative flex flex-col items-center justify-center gap-1 py-1.5 text-[11px] font-medium text-muted-foreground transition-transform active:scale-95 cursor-pointer"
              >
                <Menu className="h-5 w-5" />
                <span>More</span>
                {unreadCount > 0 && (
                  <span className="absolute right-3 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>
            </div>
          </nav>
        </div>
      </div>
    </EmployeeContext.Provider>
  );
}
