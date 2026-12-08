"use client";

import { useState } from "react";
import { Bell, CheckCheck } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  PageHeader,
} from "@/components/ui";
import { NOTIFICATIONS } from "@/data/mockData";
import type { NotificationItem } from "@/types";
import { cn } from "@/lib/cn";

export default function NotificationsPage() {
  const [items, setItems] = useState<NotificationItem[]>(NOTIFICATIONS);

  const markAllRead = () => {
    setItems((prev) => prev.map((n) => ({ ...n, unread: false })));
  };

  const toggleRead = (id: string) => {
    setItems((prev) =>
      prev.map((n) => (n.id === id ? { ...n, unread: !n.unread } : n))
    );
  };

  const unreadCount = items.filter((n) => n.unread).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications"
        description={`${unreadCount} unread operational alerts across bookings, leaves, and payroll.`}
        actions={
          <Button
            variant="secondary"
            size="sm"
            onClick={markAllRead}
            disabled={unreadCount === 0}
          >
            <CheckCheck className="h-4 w-4" />
            Mark All Read
          </Button>
        }
      />

      <div className="space-y-3">
        {items.map((item) => (
          <Card
            key={item.id}
            className={cn(
              "transition-colors",
              item.unread && "border-brand/45 bg-brand/5"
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
                    {item.unread && <Badge variant="purple">Unread</Badge>}
                    <Badge variant="default">{item.type}</Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {item.message}
                  </p>
                  <p className="text-xs text-muted-foreground/80">
                    {item.time}
                  </p>
                </div>
              </div>

              <Button
                variant="ghost"
                size="sm"
                onClick={() => toggleRead(item.id)}
              >
                {item.unread ? "Mark Read" : "Mark Unread"}
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
