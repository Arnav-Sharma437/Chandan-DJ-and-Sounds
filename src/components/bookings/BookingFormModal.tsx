"use client";

import { useState, type FormEvent } from "react";
import { AlertCircle, X } from "lucide-react";
import { Button } from "@/components/ui";
import type {
  BookingFormValues,
  DbBookingStatus,
  DbBookingWithAssignments,
} from "@/types/booking";

interface BookingFormModalProps {
  open: boolean;
  mode: "create" | "edit";
  initialBooking?: DbBookingWithAssignments | null;
  onClose: () => void;
  onSubmit: (values: BookingFormValues) => Promise<void>;
}

const STATUS_OPTIONS: DbBookingStatus[] = [
  "Crew Pending",
  "Confirmed",
  "In Progress",
  "Completed",
  "Cancelled",
];

function toTimeInput(value: string): string {
  // Supabase `time` comes as "HH:MM:SS"; HTML `<input type="time">` expects "HH:MM"
  return value ? value.slice(0, 5) : "";
}

function getInitialValues(
  mode: "create" | "edit",
  booking?: DbBookingWithAssignments | null
): BookingFormValues {
  if (mode === "edit" && booking) {
    return {
      booking_code: booking.booking_code,
      event_title: booking.event_title,
      client_name: booking.client_name,
      client_phone: booking.client_phone,
      venue: booking.venue,
      event_date: booking.event_date,
      start_time: toTimeInput(booking.start_time),
      end_time: toTimeInput(booking.end_time),
      package_type: booking.package_type,
      amount: String(booking.amount),
      required_crew: String(booking.required_crew),
      status: booking.status,
      items_to_carry: booking.items_to_carry ?? "",
      notes: booking.notes ?? "",
    };
  }

  return {
    booking_code: "",
    event_title: "",
    client_name: "",
    client_phone: "",
    venue: "",
    event_date: "",
    start_time: "18:00",
    end_time: "23:30",
    package_type: "",
    amount: "",
    required_crew: "4",
    status: "Crew Pending",
    items_to_carry: "",
    notes: "",
  };
}

export function BookingFormModal({
  open,
  mode,
  initialBooking,
  onClose,
  onSubmit,
}: BookingFormModalProps) {
  const [values, setValues] = useState<BookingFormValues>(() =>
    getInitialValues(mode, initialBooking)
  );
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);

    if (!values.event_title.trim()) {
      setFormError("Event / booking name is required.");
      return;
    }
    if (!values.client_name.trim()) {
      setFormError("Client name is required.");
      return;
    }
    if (!values.client_phone.trim()) {
      setFormError("Client phone is required.");
      return;
    }
    if (!values.venue.trim()) {
      setFormError("Venue / address is required.");
      return;
    }
    if (!values.event_date) {
      setFormError("Event date is required.");
      return;
    }
    if (!values.start_time || !values.end_time) {
      setFormError("Start time and end time are required.");
      return;
    }
    if (!values.package_type.trim()) {
      setFormError("Package type is required.");
      return;
    }

    const parsedAmount = Number(values.amount);
    if (values.amount.trim() === "" || Number.isNaN(parsedAmount) || parsedAmount < 0) {
      setFormError("Enter a valid non-negative booking amount.");
      return;
    }

    const parsedCrew = Number(values.required_crew);
    if (!Number.isInteger(parsedCrew) || parsedCrew < 1) {
      setFormError("Required crew must be a whole number of at least 1.");
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit(values);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Failed to save booking."
      );
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-border bg-surface shadow-2xl">
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-foreground">
              {mode === "create" ? "Create New Booking" : "Edit Booking"}
            </h2>
            <p className="text-xs text-muted-foreground">
              {mode === "create"
                ? "Add a new event booking."
                : `Updating ${initialBooking?.event_title ?? ""}`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          {formError && (
            <div className="flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>{formError}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">
              Event / Booking Name *
              </label>
              <input
                type="text"
                required
                value={values.event_title}
                onChange={(e) =>
                  setValues((v) => ({ ...v, event_title: e.target.value }))
                }
                placeholder="Sharma-Joshi Wedding Sangeet"
                className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
              />
            </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">
              Custom Requirements / Items to Carry (Visible to Assigned Employees)
            </label>
            <textarea
              rows={3}
              value={values.items_to_carry}
              onChange={(e) =>
                setValues((v) => ({ ...v, items_to_carry: e.target.value }))
              }
              placeholder="e.g., 4 JBL Tops, 2 Dual Bass, 12x12 Truss, 2 Cordless Mics, Generator..."
              className="w-full rounded-lg border border-border bg-surface-elevated px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Client Name *
              </label>
              <input
                type="text"
                required
                value={values.client_name}
                onChange={(e) =>
                  setValues((v) => ({ ...v, client_name: e.target.value }))
                }
                placeholder="Rajesh Sharma"
                className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Client Phone *
              </label>
              <input
                type="tel"
                required
                value={values.client_phone}
                onChange={(e) =>
                  setValues((v) => ({ ...v, client_phone: e.target.value }))
                }
                placeholder="+91 98270 10021"
                className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">
              Venue / Address *
            </label>
            <input
              type="text"
              required
              value={values.venue}
              onChange={(e) =>
                setValues((v) => ({ ...v, venue: e.target.value }))
              }
              placeholder="Rajwada Royal Lawn"
              className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Event Date *
              </label>
              <input
                type="date"
                required
                value={values.event_date}
                onChange={(e) =>
                  setValues((v) => ({ ...v, event_date: e.target.value }))
                }
                className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Start Time *
              </label>
              <input
                type="time"
                required
                value={values.start_time}
                onChange={(e) =>
                  setValues((v) => ({ ...v, start_time: e.target.value }))
                }
                className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                End Time *
              </label>
              <input
                type="time"
                required
                value={values.end_time}
                onChange={(e) =>
                  setValues((v) => ({ ...v, end_time: e.target.value }))
                }
                className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">
              Custom Requirements / Items to Carry (Visible to Assigned Employees)
            </label>
            <textarea
              rows={3}
              value={values.items_to_carry}
              onChange={(e) =>
                setValues((v) => ({ ...v, items_to_carry: e.target.value }))
              }
              placeholder="e.g., 4 JBL Tops, 2 Dual Bass, 12x12 Truss, 2 Cordless Mics, Generator..."
              className="w-full rounded-lg border border-border bg-surface-elevated px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Package Type *
              </label>
              <input
                type="text"
                required
                value={values.package_type}
                onChange={(e) =>
                  setValues((v) => ({ ...v, package_type: e.target.value }))
                }
                placeholder="Grand Line Array + 16 Sharpy Truss"
                className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">
                  Amount (₹) *
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  value={values.amount}
                  onChange={(e) =>
                    setValues((v) => ({ ...v, amount: e.target.value }))
                  }
                  placeholder="85000"
                  className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">
                  Required Crew *
                </label>
                <input
                  type="number"
                  min="1"
                  step="1"
                  required
                  value={values.required_crew}
                  onChange={(e) =>
                    setValues((v) => ({ ...v, required_crew: e.target.value }))
                  }
                  className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
                />
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">
              Custom Requirements / Items to Carry (Visible to Assigned Employees)
            </label>
            <textarea
              rows={3}
              value={values.items_to_carry}
              onChange={(e) =>
                setValues((v) => ({ ...v, items_to_carry: e.target.value }))
              }
              placeholder="e.g., 4 JBL Tops, 2 Dual Bass, 12x12 Truss, 2 Cordless Mics, Generator..."
              className="w-full rounded-lg border border-border bg-surface-elevated px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Booking Status *
              </label>
              <select
                value={values.status}
                onChange={(e) =>
                  setValues((v) => ({
                    ...v,
                    status: e.target.value as DbBookingStatus,
                  }))
                }
                className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
              >
                {STATUS_OPTIONS.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Notes (Optional)
              </label>
              <input
                type="text"
                value={values.notes}
                onChange={(e) =>
                  setValues((v) => ({ ...v, notes: e.target.value }))
                }
                placeholder="Sound check at 4 PM, generator needed..."
                className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-border pt-4">
            <Button
              variant="secondary"
              size="sm"
              onClick={onClose}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={submitting}>
              {submitting
                ? "Saving..."
                : mode === "create"
                  ? "Create Booking"
                  : "Save Changes"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
