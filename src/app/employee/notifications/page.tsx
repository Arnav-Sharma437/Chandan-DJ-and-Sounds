"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Bell, CheckCheck, ExternalLink } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { getEmployeeNotificationRoute } from "@/lib/supabase/employee";
import { useEmployeePortal } from "@/components/layout/EmployeeShell";
import { PageHeader } from "@/components/ui/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import type { DbNotification } from "@/types/operations";

export default function EmployeeNotificationsPage() {
  const { context, refreshContext } = useEmployeePortal();
  const userId = context?.userId;

  const [notifications, setNotifications] = useState<DbNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadNotifications = useCallback(async () => {
    if (!userId) return;
    const supabase = createClient();
    const { data, error: fetchError } = await supabase
      .from("notifications")
      .select("*")
      .eq("recipient_profile_id", userId)
      .order("created_at", { ascending: false });

    if (fetchError) {
      setError(fetchError.message);
    } else {
      setNotifications((data ?? []) as DbNotification[]);
    }
    setLoading(false);
  }, [userId]);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    const supabase = createClient();

    supabase
      .from("notifications")
      .select("*")
      .eq("recipient_profile_id", userId)
      .order("created_at", { ascending: false })
      .then(({ data, error: fetchError }) => {
        if (cancelled) return;
        if (fetchError) {
          setError(fetchError.message);
        } else {
          setNotifications((data ?? []) as DbNotification[]);
        }
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [userId]);

  const markAsRead = async (id: string) => {
    const supabase = createClient();
    const { error: updateError } = await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("id", id);

    if (updateError) {
      setError(updateError.message);
      return;
    }
    await loadNotifications();
    await refreshContext();
  };

  const markAllAsRead = async () => {
    if (!userId) return;
    const supabase = createClient();
    const { error: updateError } = await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("recipient_profile_id", userId)
      .eq("is_read", false);

    if (updateError) {
      setError(updateError.message);
      return;
    }
    await loadNotifications();
    await refreshContext();
  };

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications"
        description={`You have ${unreadCount} unread notification(s).`}
        actions={
          unreadCount > 0 ? (
            <Button variant="secondary" size="sm" onClick={markAllAsRead}>
              <CheckCheck className="h-4 w-4" />
              Mark All Read
            </Button>
          ) : undefined
        }
      />

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-sm text-rose-800">
          {error}
        </div>
      )}

      <Card>
        <CardContent className="divide-y divide-border p-0">
          {loading ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              Loading notifications...
            </p>
          ) : notifications.length === 0 ? (
            <div className="py-12 text-center">
              <Bell className="mx-auto mb-2 h-8 w-8 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">
                No notifications yet.
              </p>
            </div>
          ) : (
            notifications.map((notif) => {
              const targetHref = getEmployeeNotificationRoute(notif.type);
              return (
                <div
                  key={notif.id}
                  className={`flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between ${
                    notif.is_read ? "opacity-75" : "bg-brand/5"
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-foreground">
                        {notif.title}
                      </p>
                      {!notif.is_read && <Badge variant="purple">Unread</Badge>}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {notif.message}
                    </p>
                    <p className="text-[11px] text-muted-foreground/80">
                      {notif.created_at.slice(0, 16).replace("T", " ")}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <Link href={targetHref}>
                      <Button variant="ghost" size="sm">
                        Open
                        <ExternalLink className="h-3.5 w-3.5" />
                      </Button>
                    </Link>
                    {!notif.is_read && (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => markAsRead(notif.id)}
                      >
                        Mark Read
                      </Button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </CardContent>
      </Card>
    </div>
  );
}
