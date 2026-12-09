"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CalendarCheck2,
  CheckCircle2,
  Plus,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useEmployeePortal } from "@/components/layout/EmployeeShell";
import { fetchMyAssignedBookings } from "@/lib/supabase/bookings";
import { PageHeader } from "@/components/ui/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { StatCard } from "@/components/ui/StatCard";
import type {
  DbAttendanceRecord,
  DbAttendanceStatus,
  DbDutySlot,
} from "@/types/attendance";
import type { EmployeeSafeAssignedBooking } from "@/types/booking";

function EmployeeAttendanceContent() {
  const { context } = useEmployeePortal();
  const employee = context?.employee;
  const userId = context?.userId;

  const today = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const currentMonth = useMemo(() => today.slice(0, 7), [today]);

  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const [records, setRecords] = useState<DbAttendanceRecord[]>([]);
  const [assignedBookings, setAssignedBookings] = useState<
    EmployeeSafeAssignedBooking[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [attendanceDate, setAttendanceDate] = useState(today);
  const [dutySlot, setDutySlot] = useState<DbDutySlot>("Day");
  const [status, setStatus] = useState<DbAttendanceStatus>("Present");
  const [bookingId, setBookingId] = useState("");
  const [remarks, setRemarks] = useState("");

  const loadData = useCallback(async () => {
    if (!employee) return;
    const supabase = createClient();
    const monthStart = `${selectedMonth}-01`;
    const [year, mon] = selectedMonth.split("-").map(Number);
    const nextMonthDate = new Date(year, mon, 1).toISOString().slice(0, 10);

    const [attRes, bookingsList] = await Promise.all([
      supabase
        .from("attendance_records")
        .select("*")
        .eq("employee_id", employee.id)
        .gte("attendance_date", monthStart)
        .lt("attendance_date", nextMonthDate)
        .order("attendance_date", { ascending: false }),
      fetchMyAssignedBookings().catch(() => []),
    ]);

    if (attRes.error) {
      setError(attRes.error.message);
    } else {
      setRecords((attRes.data ?? []) as DbAttendanceRecord[]);
    }
    setAssignedBookings(bookingsList);
    setLoading(false);
  }, [employee, selectedMonth]);

  useEffect(() => {
    if (!employee) return;
    let cancelled = false;
    const supabase = createClient();
    const monthStart = `${selectedMonth}-01`;
    const [year, mon] = selectedMonth.split("-").map(Number);
    const nextMonthDate = new Date(year, mon, 1).toISOString().slice(0, 10);

    Promise.all([
      supabase
        .from("attendance_records")
        .select("*")
        .eq("employee_id", employee.id)
        .gte("attendance_date", monthStart)
        .lt("attendance_date", nextMonthDate)
        .order("attendance_date", { ascending: false }),
      fetchMyAssignedBookings().catch(() => []),
    ])
      .then(([attRes, bookingsList]) => {
        if (cancelled) return;
        if (attRes.error) {
          setError(attRes.error.message);
        } else {
          setRecords((attRes.data ?? []) as DbAttendanceRecord[]);
        }
        setAssignedBookings(bookingsList);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [employee, selectedMonth]);

  const handleMarkAttendance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!employee || !userId) return;

    setError(null);
    setSuccess(null);

    if (employee.status !== "Active") {
      setError("Inactive employees cannot mark attendance.");
      return;
    }

    const duplicate = records.some(
      (r) => r.attendance_date === attendanceDate && r.duty_slot === dutySlot
    );
    if (duplicate) {
      setError(
        `Attendance for ${attendanceDate} (${dutySlot} Duty) is already recorded.`
      );
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createClient();
      const { error: insertError } = await supabase
        .from("attendance_records")
        .insert({
          employee_id: employee.id,
          attendance_date: attendanceDate,
          duty_slot: dutySlot,
          status,
          booking_id: bookingId || null,
          marked_by: userId,
          corrected_by: null,
          corrected_at: null,
          remarks: remarks.trim() || null,
        });

      if (insertError) {
        if (insertError.code === "23505") {
          throw new Error(
            `Attendance for ${attendanceDate} (${dutySlot} Duty) already exists.`
          );
        }
        throw new Error(insertError.message);
      }

      setSuccess(
        `Attendance marked: ${attendanceDate} (${dutySlot} Duty - ${status}).`
      );
      setRemarks("");
      setBookingId("");
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to mark attendance."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const presentCount = records.filter((r) => r.status === "Present").length;
  const halfDayCount = records.filter((r) => r.status === "Half Day").length;
  const absentCount = records.filter((r) => r.status === "Absent").length;
  const workingDays = presentCount + halfDayCount * 0.5;

  const columns: Column<DbAttendanceRecord>[] = [
    {
      key: "date",
      header: "Date",
      render: (r) => (
        <span className="font-medium text-foreground">{r.attendance_date}</span>
      ),
    },
    {
      key: "duty",
      header: "Duty Slot",
      render: (r) => (
        <Badge variant={r.duty_slot === "Night" ? "purple" : "info"}>
          {r.duty_slot} Duty
        </Badge>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (r) => (
        <Badge
          variant={
            r.status === "Present"
              ? "success"
              : r.status === "Half Day"
              ? "warning"
              : "danger"
          }
        >
          {r.status}
        </Badge>
      ),
    },
    {
      key: "correction",
      header: "Admin Correction",
      render: (r) =>
        r.corrected_at ? (
          <Badge variant="warning">Corrected by Admin</Badge>
        ) : (
          <span className="text-xs text-muted-foreground">Self / Original</span>
        ),
    },
    {
      key: "remarks",
      header: "Remarks",
      render: (r) => (
        <span className="text-xs text-muted-foreground">
          {r.remarks || "—"}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Attendance"
        description="Mark your daily Day/Night duty attendance and review your monthly attendance history."
      />

      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-sm text-rose-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-sm text-emerald-200">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
          <span>{success}</span>
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          label="Working Days"
          value={`${workingDays}`}
          icon={CalendarCheck2}
          tone="purple"
        />
        <StatCard
          label="Present"
          value={`${presentCount}`}
          icon={CalendarCheck2}
          tone="emerald"
        />
        <StatCard
          label="Half Day"
          value={`${halfDayCount}`}
          icon={CalendarCheck2}
          tone="amber"
        />
        <StatCard
          label="Absent"
          value={`${absentCount}`}
          icon={CalendarCheck2}
          tone="rose"
        />
      </div>

      {/* Self-Mark Attendance Form */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Plus className="h-4 w-4 text-brand-light" />
            Mark Daily Attendance
          </CardTitle>
          <CardDescription>
            Day and Night duty must be marked separately. Existing records cannot
            be edited by employees.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={handleMarkAttendance}
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5"
          >
            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                Date
              </label>
              <input
                type="date"
                required
                value={attendanceDate}
                onChange={(e) => setAttendanceDate(e.target.value)}
                className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                Duty Slot
              </label>
              <select
                value={dutySlot}
                onChange={(e) => setDutySlot(e.target.value as DbDutySlot)}
                className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground"
              >
                <option value="Day">Day Duty</option>
                <option value="Night">Night Duty</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                Status
              </label>
              <select
                value={status}
                onChange={(e) =>
                  setStatus(e.target.value as DbAttendanceStatus)
                }
                className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground"
              >
                <option value="Present">Present</option>
                <option value="Half Day">Half Day</option>
                <option value="Absent">Absent</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                Assigned Booking (Optional)
              </label>
              <select
                value={bookingId}
                onChange={(e) => setBookingId(e.target.value)}
                className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground"
              >
                <option value="">None / Store Duty</option>
                {assignedBookings.map((b) => (
                  <option key={b.booking_id} value={b.booking_id}>
                    {b.event_date} — {b.venue}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-end">
              <Button
                type="submit"
                disabled={submitting}
                className="h-10 w-full"
              >
                {submitting ? "Saving..." : "Submit Attendance"}
              </Button>
            </div>

            <div className="sm:col-span-2 lg:col-span-5">
              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                Remarks (Optional)
              </label>
              <input
                type="text"
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Any duty note..."
                className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground"
              />
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Monthly Attendance History */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Attendance History</CardTitle>
            <CardDescription>
              Filter by month to inspect your attendance records
            </CardDescription>
          </div>
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="h-9 rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground"
          />
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Loading attendance records...
            </p>
          ) : (
            <DataTable
              columns={columns}
              data={records}
              keyExtractor={(r) => r.id}
              emptyMessage="No attendance records found for this month."
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function EmployeeAttendancePage() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-sm text-muted-foreground">
          Loading attendance...
        </div>
      }
    >
      <EmployeeAttendanceContent />
    </Suspense>
  );
}
