"use client";

import { useState } from "react";
import { Check, ClipboardCheck, Users } from "lucide-react";
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  PageHeader,
} from "@/components/ui";
import { BOOKINGS, EMPLOYEES } from "@/data/mockData";
import type { Booking } from "@/types";
import { cn } from "@/lib/cn";

export default function AssignBookingsPage() {
  const [bookings, setBookings] = useState<Booking[]>(
    BOOKINGS.filter((b) => b.status !== "Completed")
  );
  const [selectedBookingId, setSelectedBookingId] = useState<string>(
    bookings[0]?.id ?? ""
  );

  const selectedBooking =
    bookings.find((b) => b.id === selectedBookingId) ?? bookings[0];

  const toggleCrewMember = (employeeId: string) => {
    if (!selectedBooking) return;
    setBookings((prev) =>
      prev.map((b) => {
        if (b.id !== selectedBooking.id) return b;
        const exists = b.assignedCrewIds.includes(employeeId);
        const nextIds = exists
          ? b.assignedCrewIds.filter((id) => id !== employeeId)
          : [...b.assignedCrewIds, employeeId];
        return {
          ...b,
          assignedCrewIds: nextIds,
          status: nextIds.length >= b.requiredCrew ? "Confirmed" : "Crew Pending",
        };
      })
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Assign Bookings"
        description="Select an upcoming event and assign DJs, sound engineers, lighting techs, and helpers."
      />

      <div className="grid gap-6 lg:grid-cols-5">
        {/* Booking Selector */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ClipboardCheck className="h-4 w-4 text-violet-400" />
              Upcoming Events
            </CardTitle>
            <CardDescription>Click an event to manage its crew</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {bookings.map((b) => {
              const active = b.id === selectedBooking?.id;
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setSelectedBookingId(b.id)}
                  className={cn(
                    "w-full rounded-xl border p-3.5 text-left transition-all cursor-pointer",
                    active
                      ? "border-brand bg-brand/15 ring-1 ring-brand/40"
                      : "border-border bg-surface-elevated/60 hover:border-brand/40 hover:bg-muted/50"
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-semibold text-foreground">
                      {b.eventTitle}
                    </p>
                    <Badge
                      variant={
                        b.assignedCrewIds.length >= b.requiredCrew
                          ? "success"
                          : "warning"
                      }
                    >
                      {b.assignedCrewIds.length}/{b.requiredCrew}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {b.eventDate} · {b.venue}
                  </p>
                </button>
              );
            })}
          </CardContent>
        </Card>

        {/* Crew Assignment Grid */}
        <Card className="lg:col-span-3">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-violet-400" />
                  {selectedBooking?.eventTitle ?? "Select Event"}
                </CardTitle>
                <CardDescription>
                  {selectedBooking
                    ? `${selectedBooking.packageType} · Required Crew: ${selectedBooking.requiredCrew}`
                    : "Choose an event on the left"}
                </CardDescription>
              </div>
              {selectedBooking && (
                <Badge
                  variant={
                    selectedBooking.status === "Confirmed" ? "success" : "warning"
                  }
                >
                  {selectedBooking.status}
                </Badge>
              )}
            </div>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            {EMPLOYEES.map((emp) => {
              const isAssigned =
                selectedBooking?.assignedCrewIds.includes(emp.id) ?? false;
              const onLeave = emp.status === "On Leave";
              return (
                <button
                  key={emp.id}
                  type="button"
                  disabled={onLeave}
                  onClick={() => toggleCrewMember(emp.id)}
                  className={cn(
                    "flex items-center justify-between gap-3 rounded-xl border p-3.5 text-left transition-all",
                    onLeave
                      ? "cursor-not-allowed border-border/50 bg-surface-elevated/30 opacity-50"
                      : "cursor-pointer",
                    isAssigned
                      ? "border-brand bg-brand/15 ring-1 ring-brand/40"
                      : "border-border bg-surface-elevated/60 hover:border-brand/40"
                  )}
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-foreground">
                      {emp.name}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {emp.role} {onLeave ? "· On Leave" : ""}
                    </p>
                  </div>
                  <div
                    className={cn(
                      "flex h-6 w-6 shrink-0 items-center justify-center rounded-md border",
                      isAssigned
                        ? "border-brand bg-brand text-white"
                        : "border-border bg-surface"
                    )}
                  >
                    {isAssigned && <Check className="h-3.5 w-3.5" />}
                  </div>
                </button>
              );
            })}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
