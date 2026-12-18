"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import { CalendarClock, MapPin } from "lucide-react";
import { fetchMyAssignedBookings } from "@/lib/supabase/bookings";
import { PageHeader } from "@/components/ui/PageHeader";
import { Badge } from "@/components/ui/Badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { DataTable, type Column } from "@/components/ui/DataTable";
import type { EmployeeSafeAssignedBooking } from "@/types/booking";

function EmployeeBookingsContent() {
  const today = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const [bookings, setBookings] = useState<EmployeeSafeAssignedBooking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchMyAssignedBookings()
      .then((list) => {
        if (!cancelled) setBookings(list);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Failed to load assigned bookings."
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const upcoming = bookings
    .filter((b) => b.event_date >= today)
    .sort((a, b) => a.event_date.localeCompare(b.event_date));
  const completed = bookings
    .filter((b) => b.event_date < today)
    .sort((a, b) => b.event_date.localeCompare(a.event_date));

  const columns: Column<EmployeeSafeAssignedBooking>[] = [
    {
      key: "event_date",
      header: "Event Date",
      render: (b) => (
        <span className="font-medium text-foreground">{b.event_date}</span>
      ),
    },
    {
      key: "venue",
      header: "Venue / Address",
      render: (b) => (
        <span className="flex items-center gap-1.5 text-foreground">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-brand-light" />
          {b.venue}
        </span>
      ),
    },
    {
      key: "timings",
      header: "Duty Timings",
      render: (b) => (
        <span className="text-muted-foreground">
          {b.start_time.slice(0, 5)} – {b.end_time.slice(0, 5)}
        </span>
      ),
    },
    {
      key: "items_to_carry",
      header: "Items to Carry",
      render: (b) =>
        b.items_to_carry ? (
          <span className="block max-w-[260px] whitespace-pre-wrap text-xs text-foreground">
            {b.items_to_carry}
          </span>
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        ),
    },
    {
      key: "assigned_at",
      header: "Assigned Date",
      render: (b) => (
        <span className="text-xs text-muted-foreground">
          {b.assigned_at.slice(0, 10)}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Bookings"
        description="View your assigned event dates, venues, and duty timings."
      />

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-sm text-rose-800">
          {error}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CalendarClock className="h-4 w-4 text-brand-light" />
            Upcoming Assigned Bookings ({upcoming.length})
          </CardTitle>
          <CardDescription>
            Events scheduled for today and upcoming dates
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Loading assigned bookings...
            </p>
          ) : (
            <DataTable
              columns={[
                ...columns,
                {
                  key: "badge",
                  header: "Status",
                  render: (b) => (
                    <Badge
                      variant={b.event_date === today ? "success" : "purple"}
                    >
                      {b.event_date === today ? "Today" : "Upcoming"}
                    </Badge>
                  ),
                },
              ]}
              data={upcoming}
              keyExtractor={(b) => b.assignment_id}
              emptyMessage="No upcoming assigned bookings."
            />
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Past Assigned Bookings ({completed.length})</CardTitle>
          <CardDescription>Completed event assignments</CardDescription>
        </CardHeader>
        <CardContent>
          <DataTable
            columns={columns}
            data={completed}
            keyExtractor={(b) => b.assignment_id}
            emptyMessage="No past assigned bookings."
          />
        </CardContent>
      </Card>
    </div>
  );
}

export default function EmployeeBookingsPage() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-sm text-muted-foreground">
          Loading bookings...
        </div>
      }
    >
      <EmployeeBookingsContent />
    </Suspense>
  );
}
