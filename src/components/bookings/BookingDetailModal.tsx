"use client";

import Link from "next/link";
import { Calendar, Clock, MapPin, Phone, Users, X } from "lucide-react";
import { Badge, Button } from "@/components/ui";
import { formatINR } from "@/lib/format";
import type { DbBookingStatus, DbBookingWithAssignments } from "@/types/booking";

interface BookingDetailModalProps {
  booking: DbBookingWithAssignments | null;
  onClose: () => void;
  onEdit: (booking: DbBookingWithAssignments) => void;
  onStatusChange: (
    booking: DbBookingWithAssignments,
    status: DbBookingStatus
  ) => Promise<void>;
}

const STATUS_OPTIONS: DbBookingStatus[] = [
  "Crew Pending",
  "Confirmed",
  "In Progress",
  "Completed",
  "Cancelled",
];

export function BookingDetailModal({
  booking,
  onClose,
  onEdit,
  onStatusChange,
}: BookingDetailModalProps) {
  if (!booking) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-border bg-surface shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-border px-6 py-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                variant={
                  booking.status === "Confirmed" ||
                  booking.status === "Completed"
                    ? "success"
                    : booking.status === "Cancelled"
                      ? "danger"
                      : booking.status === "In Progress"
                        ? "info"
                        : "warning"
                }
              >
                {booking.status}
              </Badge>
            </div>
            <h2 className="text-lg font-bold text-foreground">
              {booking.event_title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
            aria-label="Close booking details"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-5 p-6 text-sm">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2 rounded-xl border border-border bg-surface-elevated/60 p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Client &amp; Package
              </p>
              <p className="font-semibold text-foreground">
                {booking.client_name}
              </p>
              <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                <Phone className="h-3.5 w-3.5 text-violet-400" />
                {booking.client_phone}
              </p>
              <p className="pt-1 text-xs text-foreground">
                Package:{" "}
                <span className="text-violet-700">{booking.package_type}</span>
              </p>
              <p className="text-base font-bold text-emerald-700">
                {formatINR(booking.amount)}
              </p>
            </div>

            <div className="space-y-2 rounded-xl border border-border bg-surface-elevated/60 p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Schedule &amp; Venue
              </p>
              <p className="inline-flex items-center gap-1.5 text-xs text-foreground">
                <Calendar className="h-3.5 w-3.5 text-violet-400" />
                {booking.event_date}
              </p>
              <p className="inline-flex items-center gap-1.5 text-xs text-foreground">
                <Clock className="h-3.5 w-3.5 text-violet-400" />
                {booking.start_time.slice(0, 5)} – {booking.end_time.slice(0, 5)}
              </p>
              <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-violet-400" />
                <span>{booking.venue}</span>
              </p>
            </div>
          </div>

          {booking.items_to_carry && (
            <div className="rounded-xl border border-violet-500/25 bg-violet-500/5 p-3.5 text-xs text-foreground">
              <p className="mb-1 font-semibold text-violet-700">
                Custom Requirements / Items to Carry
              </p>
              <p className="whitespace-pre-wrap text-muted-foreground">
                {booking.items_to_carry}
              </p>
            </div>
          )}

          {booking.notes && (
            <div className="rounded-xl border border-border bg-surface-elevated/40 p-3.5 text-xs text-muted-foreground">
              <span className="font-semibold text-foreground">Notes: </span>
              {booking.notes}
            </div>
          )}

          {/* Assigned Crew + Assignment History */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <Users className="h-3.5 w-3.5 text-violet-400" />
                Assigned Crew ({booking.booking_assignments.length} /{" "}
                {booking.required_crew})
              </p>
              <Link href="/assign-bookings">
                <Button variant="ghost" size="sm">
                  Manage Assignments
                </Button>
              </Link>
            </div>

            {booking.booking_assignments.length === 0 ? (
              <p className="rounded-lg border border-dashed border-border px-4 py-4 text-center text-xs text-muted-foreground">
                No employees assigned to this booking yet.
              </p>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                {booking.booking_assignments.map((a) => (
                  <div
                    key={a.id}
                    className="flex items-center justify-between rounded-lg border border-border bg-surface-elevated/60 px-3 py-2 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-foreground">
                        {a.employee?.full_name ?? "Unknown"}
                      </p>
                    </div>
                    <span className="text-[11px] text-muted-foreground">
                      {new Date(a.assigned_at).toLocaleDateString("en-IN")}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Booking History & Quick Status Update */}
          <div className="flex flex-col justify-between gap-3 border-t border-border pt-4 sm:flex-row sm:items-center">
            <div className="space-y-0.5 text-[11px] text-muted-foreground">
              <p>
                Created:{" "}
                {new Date(booking.created_at).toLocaleString("en-IN")}
              </p>
              <p>
                Last Updated:{" "}
                {new Date(booking.updated_at).toLocaleString("en-IN")}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={booking.status}
                onChange={(e) =>
                  void onStatusChange(
                    booking,
                    e.target.value as DbBookingStatus
                  )
                }
                className="h-9 rounded-lg border border-border bg-surface-elevated px-2.5 text-xs text-foreground focus:border-brand focus:outline-none"
              >
                {STATUS_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => onEdit(booking)}
              >
                Edit Booking
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
