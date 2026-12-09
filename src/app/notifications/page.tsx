"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  Bell,
  CheckCheck,
  RefreshCw,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  PageHeader,
  SearchFilterBar,
} from "@/components/ui";
import { createClient } from "@/lib/supabase/client";
import { getNotificationRoute } from "@/lib/supabase/notifications";
import type { DbNotification } from "@/types/operations";
import { cn } from "@/lib/cn";

export default function NotificationsPage() {
  const [items, setItems] = useState<DbNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [readFilter, setReadFilter] = useState("ALL");

  const loadNotifications = useCallback(async () => {
    const supabase = createClient();
    const { data, error: fetchErr } = await supabase
      .from("notifications")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100);

    if (fetchErr) throw new Error(fetchErr.message);
    return (data ?? []) as DbNotification[];
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(await loadNotifications());
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load notifications."
      );
    } finally {
      setLoading(false);
    }
  }, [loadNotifications]);

  useEffect(() => {
    let cancelled = false;
    loadNotifications()
      .then((rows) => {
        if (!cancelled) {
          setItems(rows);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Failed to load notifications."
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [loadNotifications]);

  const markAllRead = async () => {
    const unreadIds = items.filter((n) => !n.is_read).map((n) => n.id);
    if (unreadIds.length === 0) return;

    const supabase = createClient();
    const { error: updErr } = await supabase
      .from("notifications")
      .update({ is_read: true })
      .in("id", unreadIds);

    if (updErr) {
      setError(updErr.message);
      return;
    }
    setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
  };

  const toggleRead = async (item: DbNotification) => {
    const nextRead = !item.is_read;
    const supabase = createClient();
    const { error: updErr } = await supabase
      .from("notifications")
      .update({ is_read: nextRead })
      .eq("id", item.id);

    if (updErr) {
      setError(updErr.message);
      return;
    }
    setItems((prev) =>
      prev.map((n) => (n.id === item.id ? { ...n, is_read: nextRead } : n))
    );
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      const matchesRead =
        readFilter === "ALL" ||
        (readFilter === "UNREAD" && !item.is_read) ||
        (readFilter === "READ" && item.is_read);
      const matchesSearch =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.message.toLowerCase().includes(q) ||
        item.type.toLowerCase().includes(q);
      return matchesRead && matchesSearch;
    });
  }, [items, search, readFilter]);

  const unreadCount = items.filter((n) => !n.is_read).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications"
        description={`${unreadCount} unread alert(s) across bookings, leaves, salaries, advances, rules, and tasks.`}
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
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void markAllRead()}
              disabled={unreadCount === 0}
            >
              <CheckCheck className="h-4 w-4" />
              Mark All Read
            </Button>
          </>
        }
      />

      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-sm text-rose-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      <SearchFilterBar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search notifications..."
        filterValue={readFilter}
        onFilterChange={setReadFilter}
        filterOptions={[
          { label: "All", value: "ALL" },
          { label: `Unread (${unreadCount})`, value: "UNREAD" },
          { label: "Read", value: "READ" },
        ]}
      />

      {loading ? (
        <div className="flex items-center justify-center rounded-xl border border-border bg-surface/95 py-16 text-sm text-muted-foreground">
          Loading notifications from Supabase...
        </div>
      ) : filtered.length === 0 ? (
        <Card className="p-10 text-center">
          <p className="text-sm text-muted-foreground">
            No notifications found.
          </p>
        </Card>
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => {
            const href = getNotificationRoute(item.type);
            return (
              <Card
                key={item.id}
                className={cn(
                  "transition-colors",
                  !item.is_read && "border-brand/45 bg-brand/5"
                )}
              >
                <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                  <div className="flex items-start gap-3.5">
                    <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-brand/25 bg-brand/15 text-violet-300">
                      <Bell className="h-4 w-4" />
                    </div>
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-foreground">
                          {item.title}
                        </p>
                        {!item.is_read && (
                          <Badge variant="purple">Unread</Badge>
                        )}
                        <Badge variant="default">{item.type}</Badge>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {item.message}
                      </p>
                      <p className="font-mono text-xs text-muted-foreground/80">
                        {new Date(item.created_at).toLocaleString("en-IN")}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <Link href={href}>
                      <Button variant="secondary" size="sm">
                        Open <ArrowRight className="h-3.5 w-3.5" />
                      </Button>
                    </Link>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => void toggleRead(item)}
                    >
                      {item.is_read ? "Mark Unread" : "Mark Read"}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
