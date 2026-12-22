"use client";

import type { ReactNode } from "react";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  CalendarCheck2,
  CalendarClock,
  IndianRupee,
  LayoutDashboard,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import { NAV_GROUPS } from "@/lib/navigation";
import { APP_CONFIG } from "@/lib/constants";
import { createClient } from "@/lib/supabase/client";
import { NotificationAlertListener } from "@/components/notifications/NotificationAlertListener";
import { cn } from "@/lib/cn";

export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [pendingLeavesCount, setPendingLeavesCount] = useState(0);
  const [pendingAdvancesCount, setPendingAdvancesCount] = useState(0);

  const isPublicOrEmployee =
    pathname === "/" ||
    pathname === "/login" ||
    pathname === "/employee" ||
    pathname.startsWith("/employee/");

  const refreshCounts = useCallback(async () => {
    if (isPublicOrEmployee) return;
    const supabase = createClient();
    const [notifRes, leaveRes, advRes] = await Promise.all([
      supabase
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .eq("is_read", false),
      supabase
        .from("leave_requests")
        .select("id", { count: "exact", head: true })
        .eq("status", "Pending"),
      supabase
        .from("advance_payments")
        .select("id", { count: "exact", head: true })
        .eq("status", "Pending"),
    ]);

    if (typeof notifRes.count === "number") setUnreadCount(notifRes.count);
    if (typeof leaveRes.count === "number")
      setPendingLeavesCount(leaveRes.count);
    if (typeof advRes.count === "number")
      setPendingAdvancesCount(advRes.count);
  }, [isPublicOrEmployee]);

  useEffect(() => {
    if (isPublicOrEmployee) return;
    let cancelled = false;
    const supabase = createClient();
    Promise.all([
      supabase
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .eq("is_read", false),
      supabase
        .from("leave_requests")
        .select("id", { count: "exact", head: true })
        .eq("status", "Pending"),
      supabase
        .from("advance_payments")
        .select("id", { count: "exact", head: true })
        .eq("status", "Pending"),
    ]).then(([notifRes, leaveRes, advRes]) => {
      if (cancelled) return;
      if (typeof notifRes.count === "number") setUnreadCount(notifRes.count);
      if (typeof leaveRes.count === "number")
        setPendingLeavesCount(leaveRes.count);
      if (typeof advRes.count === "number")
        setPendingAdvancesCount(advRes.count);
    });
    return () => {
      cancelled = true;
    };
  }, [isPublicOrEmployee, pathname]);

  if (isPublicOrEmployee) {
    return <>{children}</>;
  }

  const totalActionAlerts =
    unreadCount + pendingLeavesCount + pendingAdvancesCount;

  const handleLogout = async () => {
    setSigningOut(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
    } finally {
      setMobileOpen(false);
      router.replace("/login");
      router.refresh();
    }
  };

  const currentNav = NAV_GROUPS.flatMap((g) => g.items).find(
    (item) => item.href === pathname
  );

  const sidebarContent = (
    <div className="flex h-full flex-col bg-sidebar text-foreground">
      {/* Brand Header */}
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-border px-4">
        <Link
          href="/admin"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-3"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/chandan-logo.jpg"
            alt="Chandan DJ & Sounds"
            className="h-10 w-12 rounded-lg border border-amber-500/40 bg-black object-contain p-0.5"
          />
          <div className="min-w-0">
            <p className="truncate text-sm font-bold tracking-tight text-foreground">
              {APP_CONFIG.name}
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
          aria-label="Close navigation menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation Groups */}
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
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    "group flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-all",
                    isActive
                      ? "bg-violet-50 text-violet-800 shadow-xs ring-1 ring-violet-200"
                      : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"
                  )}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <Icon
                      className={cn(
                        "h-4 w-4 shrink-0 transition-colors",
                        isActive
                          ? "text-violet-700"
                          : "text-muted-foreground group-hover:text-foreground"
                      )}
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {(() => {
                    const dynamicCount =
                      item.href === "/notifications"
                        ? unreadCount
                        : item.href === "/leave-management"
                        ? pendingLeavesCount
                        : item.href === "/advance-payments"
                        ? pendingAdvancesCount
                        : 0;
                    const badgeLabel =
                      dynamicCount > 0 ? String(dynamicCount) : item.badge;
                    if (!badgeLabel) return null;
                    return (
                      <span
                        className={cn(
                          "ml-2 rounded-full px-2 py-0.5 text-[10px] font-bold",
                          isActive
                            ? "bg-brand text-white"
                            : dynamicCount > 0
                            ? "bg-rose-600 text-white"
                            : "bg-violet-100 text-violet-700"
                        )}
                      >
                        {badgeLabel}
                      </span>
                    );
                  })()}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Sidebar Footer */}
      <div className="space-y-2 border-t border-border p-3">
        <div className="flex items-center gap-3 rounded-lg bg-surface-elevated/80 px-3 py-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand/25 text-xs font-bold text-violet-800 ring-1 ring-brand/40">
            CS
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-foreground">
              Chandan Sharma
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
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-border bg-surface-elevated/60 px-3 py-2 text-xs font-medium text-muted-foreground transition-colors hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-800 disabled:opacity-50 cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" />
          {signingOut ? "Signing out..." : "Sign Out"}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen w-full">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-border lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile & Tablet Drawer */}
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

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between border-b border-border bg-background/85 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-amber-500/35 bg-surface text-foreground hover:bg-muted lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <Link href="/admin" className="flex items-center gap-2 lg:hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/chandan-logo.jpg"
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
              href="/notifications"
              className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface text-muted-foreground transition-colors hover:border-brand/40 hover:text-foreground"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-brand text-[10px] font-bold text-white">
                  {unreadCount}
                </span>
              )}
            </Link>
            <Link
              href="/settings"
              className="hidden items-center gap-2 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-brand/40 sm:inline-flex"
            >
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              Peak Season Active
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              disabled={signingOut}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-medium text-muted-foreground transition-colors hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-50 cursor-pointer"
              aria-label="Sign out"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">
                {signingOut ? "Signing out..." : "Logout"}
              </span>
            </button>
          </div>
        </header>

        <main className="flex-1 overflow-x-hidden px-3.5 py-4 pb-24 sm:px-6 lg:px-8 lg:py-6 lg:pb-8">
          <div className="mx-auto w-full max-w-7xl">{children}</div>
        </main>

        <NotificationAlertListener
          isAdmin
          notificationsHref="/notifications"
          onNewNotification={() => void refreshCounts()}
        />

        {/* Native Mobile App Bottom Navigation */}
        <nav
          aria-label="Mobile navigation"
          className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/90 backdrop-blur-lg pb-[env(safe-area-inset-bottom)] lg:hidden"
        >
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
                  : pathname === tab.href || pathname.startsWith(`${tab.href}/`);
              return (
                <Link
                  key={tab.href}
                  href={tab.href}
                  className={cn(
                    "flex flex-col items-center justify-center gap-1 py-1.5 text-[11px] font-medium transition-transform active:scale-95",
                    active ? "text-violet-700 font-semibold" : "text-muted-foreground"
                  )}
                >
                  <Icon
                    className={cn(
                      "h-5 w-5",
                      active ? "text-violet-700" : "text-muted-foreground"
                    )}
                  />
                  <span className="truncate">{tab.label}</span>
                </Link>
              );
            })}
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="relative flex flex-col items-center justify-center gap-1 py-1.5 text-[11px] font-medium text-muted-foreground transition-transform active:scale-95 cursor-pointer"
            >
              <Menu className="h-5 w-5" />
              <span>More</span>
              {totalActionAlerts > 0 && (
                <span className="absolute right-3 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
                  {totalActionAlerts}
                </span>
              )}
            </button>
          </div>
        </nav>
      </div>
    </div>
  );
}
