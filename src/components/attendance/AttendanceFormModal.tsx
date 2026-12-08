"use client";

import { useState, type FormEvent } from "react";
import { AlertCircle, X } from "lucide-react";
import { Button } from "@/components/ui";
import type {
  AttendanceBookingOption,
  AttendanceEmployeeOption,
  AttendanceFormValues,
  DbAttendanceRecord,
  DbAttendanceStatus,
  DbDutySlot,
} from "@/types/attendance";

interface AttendanceFormModalProps {
  open: boolean;
  mode: "create" | "edit";
  initialRecord?: DbAttendanceRecord | null;
  defaultDate: string;
  employees: AttendanceEmployeeOption[];
  bookings: AttendanceBookingOption[];
  onClose: () => void;
  onSubmit: (values: AttendanceFormValues) => Promise<void>;
}

function toTimeInputValue(isoString: string | null): string {
  if (!isoString) return "";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

function getInitialValues(
  mode: "create" | "edit",
  defaultDate: string,
  employees: AttendanceEmployeeOption[],
  initialRecord?: DbAttendanceRecord | null
): AttendanceFormValues {
  if (mode === "edit" && initialRecord) {
    return {
      employee_id: initialRecord.employee_id,
      attendance_date: initialRecord.attendance_date,
      duty_slot: initialRecord.duty_slot,
      status: initialRecord.status,
      check_in_time: toTimeInputValue(initialRecord.check_in_time),
      check_out_time: toTimeInputValue(initialRecord.check_out_time),
      booking_id: initialRecord.booking_id ?? "",
      remarks: initialRecord.remarks ?? "",
    };
  }

  const firstActive = employees.find((e) => e.status === "Active");
  return {
    employee_id: firstActive?.id ?? employees[0]?.id ?? "",
    attendance_date: defaultDate,
    duty_slot: "Day",
    status: "Present",
    check_in_time: "",
    check_out_time: "",
    booking_id: "",
    remarks: "",
  };
}

export function AttendanceFormModal({
  open,
  mode,
  initialRecord,
  defaultDate,
  employees,
  bookings,
  onClose,
  onSubmit,
}: AttendanceFormModalProps) {
  const [values, setValues] = useState<AttendanceFormValues>(() =>
    getInitialValues(mode, defaultDate, employees, initialRecord)
  );
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  if (!open) return null;

  const activeEmployees = employees.filter(
    (e) => e.status === "Active" || e.id === values.employee_id
  );

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);

    if (!values.employee_id) {
      setFormError("Please select an employee.");
      return;
    }
    if (!values.attendance_date) {
      setFormError("Attendance date is required.");
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit(values);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Failed to save attendance record."
      );
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-border bg-surface shadow-2xl">
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-foreground">
              {mode === "create" ? "Mark Attendance" : "Correct Attendance"}
            </h2>
            <p className="text-xs text-muted-foreground">
              {mode === "create"
                ? "Record Day or Night duty attendance for an employee."
                : "Admin correction will be logged with corrected_by and corrected_at."}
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
            <div className="flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>{formError}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">
              Employee *
            </label>
            <select
              required
              disabled={mode === "edit"}
              value={values.employee_id}
              onChange={(e) =>
                setValues((v) => ({ ...v, employee_id: e.target.value }))
              }
              className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground disabled:opacity-60 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
            >
              <option value="" disabled>
                Select employee...
              </option>
              {activeEmployees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.full_name} ({emp.employee_code})
                </option>
              ))}
            </select>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Date *
              </label>
              <input
                type="date"
                required
                disabled={mode === "edit"}
                value={values.attendance_date}
                onChange={(e) =>
                  setValues((v) => ({ ...v, attendance_date: e.target.value }))
                }
                className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground disabled:opacity-60 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Duty Slot *
              </label>
              <select
                disabled={mode === "edit"}
                value={values.duty_slot}
                onChange={(e) =>
                  setValues((v) => ({
                    ...v,
                    duty_slot: e.target.value as DbDutySlot,
                  }))
                }
                className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground disabled:opacity-60 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
              >
                <option value="Day">Day Duty</option>
                <option value="Night">Night Duty</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Status *
              </label>
              <select
                value={values.status}
                onChange={(e) =>
                  setValues((v) => ({
                    ...v,
                    status: e.target.value as DbAttendanceStatus,
                  }))
                }
                className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
              >
                <option value="Present">Present</option>
                <option value="Absent">Absent</option>
                <option value="Half Day">Half Day</option>
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Check-In Time (Optional)
              </label>
              <input
                type="time"
                value={values.check_in_time}
                onChange={(e) =>
                  setValues((v) => ({ ...v, check_in_time: e.target.value }))
                }
                className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Check-Out Time (Optional)
              </label>
              <input
                type="time"
                value={values.check_out_time}
                onChange={(e) =>
                  setValues((v) => ({ ...v, check_out_time: e.target.value }))
                }
                className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">
              Linked Booking (Optional)
            </label>
            <select
              value={values.booking_id}
              onChange={(e) =>
                setValues((v) => ({ ...v, booking_id: e.target.value }))
              }
              className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
            >
              <option value="">None (Godown / General Duty)</option>
              {bookings.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.booking_code} — {b.event_title} ({b.event_date})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">
              Remarks (Optional)
            </label>
            <textarea
              rows={2}
              value={values.remarks}
              onChange={(e) =>
                setValues((v) => ({ ...v, remarks: e.target.value }))
              }
              placeholder="Site notes or correction reason..."
              className="w-full rounded-lg border border-border bg-surface-elevated px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
            />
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
                  ? "Save Attendance"
                  : "Save Correction"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
