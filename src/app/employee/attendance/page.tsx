"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Bike,
  CalendarCheck2,
  CheckCircle2,
  Clock,
  LogOut as CheckOutIcon,
  MapPin,
  Plus,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useEmployeePortal } from "@/components/layout/EmployeeShell";
import { fetchMyAssignedBookings } from "@/lib/supabase/bookings";
import { captureBrowserGps, formatGpsLocation } from "@/lib/location/gps";
import { formatINR } from "@/lib/format";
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
  DbWorkMode,
} from "@/types/attendance";
import type { EmployeeSafeAssignedBooking } from "@/types/booking";

function formatShortTime(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function EmployeeAttendanceContent() {
  const { context } = useEmployeePortal();
  const employee = context?.employee;

  const today = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const currentMonth = useMemo(() => today.slice(0, 7), [today]);

  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const [records, setRecords] = useState<DbAttendanceRecord[]>([]);
  const [assignedBookings, setAssignedBookings] = useState<
    EmployeeSafeAssignedBooking[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [checkingOutId, setCheckingOutId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [dutySlot, setDutySlot] = useState<DbDutySlot>("Day");
  const [status, setStatus] = useState<DbAttendanceStatus>("Present");
  const [workMode, setWorkMode] = useState<DbWorkMode>("Operational");
  const [bikeBrought, setBikeBrought] = useState(false);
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

  const handleCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!employee) return;

    setError(null);
    setSuccess(null);

    if (employee.status !== "Active") {
      setError("Inactive employees cannot mark attendance.");
      return;
    }

    const alreadyMarkedToday = records.some((r) => r.attendance_date === today);
    if (alreadyMarkedToday) {
      setError(
        `Attendance already marked for ${today}. Only one attendance per day is allowed.`
      );
      return;
    }

    setSubmitting(true);
    try {
      const gps = await captureBrowserGps();
      const supabase = createClient();

      const { error: rpcError } = await supabase.rpc("employee_check_in", {
        p_duty_slot: dutySlot,
        p_status: status,
        p_work_mode: workMode,
        p_bike_brought: bikeBrought,
        p_booking_id: bookingId || null,
        p_lat: gps.lat,
        p_lng: gps.lng,
        p_location_status: gps.status,
        p_remarks: remarks.trim() || null,
      });

      if (rpcError) {
        throw new Error(rpcError.message);
      }

      setSuccess(
        `Checked in for ${today} (${dutySlot} - ${status}). Location: ${gps.status}${
          gps.lat !== null ? ` (${gps.lat}, ${gps.lng})` : ""
        }.`
      );
      setRemarks("");
      setBookingId("");
      setBikeBrought(false);
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to mark attendance."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCheckOut = async (record: DbAttendanceRecord) => {
    if (record.check_out_time) return;
    setError(null);
    setSuccess(null);
    setCheckingOutId(record.id);

    try {
      const gps = await captureBrowserGps();
      const supabase = createClient();
      const { error: rpcError } = await supabase.rpc("employee_check_out", {
        p_attendance_id: record.id,
        p_lat: gps.lat,
        p_lng: gps.lng,
        p_location_status: gps.status,
      });

      if (rpcError) {
        throw new Error(rpcError.message);
      }

      setSuccess(
        `Checked out for ${record.attendance_date} (${record.duty_slot}). Location: ${gps.status}.`
      );
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to check out.");
    } finally {
      setCheckingOutId(null);
    }
  };

  const presentCount = records.filter((r) => r.status === "Present").length;
  const halfDayCount = records.filter((r) => r.status === "Half Day").length;
  const absentCount = records.filter((r) => r.status === "Absent").length;
  const workingDays = presentCount + halfDayCount * 0.5;
  const monthlyEarnings = records.reduce(
    (sum, r) => sum + Number(r.daily_earning ?? 0),
    0
  );

  const alreadyMarkedToday = records.some((r) => r.attendance_date === today);
  const openCheckIns = records.filter(
    (r) =>
      r.attendance_date === today &&
      r.check_in_time !== null &&
      r.check_out_time === null
  );

  const isDailyWage = employee?.employee_type === "Daily Wages";
  const opRate = Number(employee?.daily_wage ?? 0);
  const nonOpRate = Number(
    employee?.non_operational_daily_wage ?? employee?.daily_wage ?? 0
  );

  const columns: Column<DbAttendanceRecord>[] = [
    {
      key: "date",
      header: "Date",
      render: (r) => (
        <div>
          <p className="font-medium text-foreground">{r.attendance_date}</p>
          <div className="mt-1 flex flex-wrap items-center gap-1">
            <Badge variant={r.duty_slot === "Night" ? "purple" : "info"}>
              {r.duty_slot}
            </Badge>
            {isDailyWage && (
              <Badge
                variant={
                  r.work_mode === "Non-Operational" ? "warning" : "default"
                }
              >
                {r.work_mode}
              </Badge>
            )}
            {r.bike_brought && (
              <Badge variant="success">
                <Bike className="h-3 w-3" />
                Bike
              </Badge>
            )}
          </div>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (r) => (
        <div className="space-y-1">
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
          {isDailyWage && (
            <p className="text-xs font-semibold text-emerald-700">
              {formatINR(Number(r.daily_earning ?? 0))}
            </p>
          )}
        </div>
      ),
    },
    {
      key: "checkin",
      header: "Check-In & GPS",
      render: (r) => (
        <div className="text-xs space-y-0.5">
          <p className="font-medium text-foreground flex items-center gap-1">
            <Clock className="h-3 w-3 text-violet-700" />
            {formatShortTime(r.check_in_time)}
          </p>
          <p className="text-muted-foreground flex items-center gap-1">
            <MapPin className="h-3 w-3 shrink-0" />
            {formatGpsLocation(
              r.check_in_lat,
              r.check_in_lng,
              r.check_in_location_status
            )}
          </p>
        </div>
      ),
    },
    {
      key: "checkout",
      header: "Check-Out & GPS",
      render: (r) => (
        <div className="text-xs space-y-0.5">
          <p className="font-medium text-foreground flex items-center gap-1">
            <Clock className="h-3 w-3 text-emerald-700" />
            {formatShortTime(r.check_out_time)}
          </p>
          <p className="text-muted-foreground flex items-center gap-1">
            <MapPin className="h-3 w-3 shrink-0" />
            {formatGpsLocation(
              r.check_out_lat,
              r.check_out_lng,
              r.check_out_location_status
            )}
          </p>
        </div>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (r) =>
        r.check_in_time && !r.check_out_time ? (
          <Button
            variant="secondary"
            size="sm"
            disabled={checkingOutId === r.id}
            onClick={() => void handleCheckOut(r)}
          >
            <CheckOutIcon className="h-3.5 w-3.5" />
            {checkingOutId === r.id ? "Checking Out..." : "Check-out"}
          </Button>
        ) : r.corrected_at ? (
          <Badge variant="warning">Corrected by Admin</Badge>
        ) : (
          <span className="text-xs text-muted-foreground">
            {r.check_out_time ? "Completed" : "—"}
          </span>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Attendance"
        description="Check in with GPS location & server timestamp, mark Day/Night or Day + Night duty, and check out when done."
      />

      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-sm text-rose-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-sm text-emerald-800">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          <span>{success}</span>
        </div>
      )}

      {/* Active Open Check-Out Banner */}
      {openCheckIns.length > 0 && (
        <Card className="border-violet-300 bg-violet-50/70">
          <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-bold text-foreground">
                Active Shift Checked In Today
              </p>
              <p className="text-xs text-muted-foreground">
                Checked in at {formatShortTime(openCheckIns[0].check_in_time)} (
                {openCheckIns[0].duty_slot}). Tap Check-out when your duty
                finishes.
              </p>
            </div>
            <Button
              size="sm"
              disabled={checkingOutId === openCheckIns[0].id}
              onClick={() => void handleCheckOut(openCheckIns[0])}
            >
              <CheckOutIcon className="h-4 w-4" />
              {checkingOutId === openCheckIns[0].id
                ? "Capturing GPS & Checking Out..."
                : "Check-out Now"}
            </Button>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          label="Working Days"
          value={`${workingDays}`}
          icon={CalendarCheck2}
          tone="purple"
        />
        <StatCard
          label="Present / Half"
          value={`${presentCount} / ${halfDayCount}`}
          icon={CalendarCheck2}
          tone="emerald"
        />
        <StatCard
          label="Absent"
          value={`${absentCount}`}
          icon={CalendarCheck2}
          tone="rose"
        />
        <StatCard
          label={isDailyWage ? "Daily Wage Earned" : "Bike Days"}
          value={
            isDailyWage
              ? formatINR(monthlyEarnings)
              : `${records.filter((r) => r.bike_brought).length}`
          }
          icon={CalendarCheck2}
          tone="amber"
        />
      </div>

      {/* Check-In Form */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Plus className="h-4 w-4 text-violet-700" />
            Today&apos;s Attendance Check-In ({today})
          </CardTitle>
          <CardDescription>
            Only today&apos;s attendance can be marked (one entry per day). Server
            timestamp and browser GPS location are captured automatically.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {alreadyMarkedToday ? (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-800">
              Today&apos;s attendance ({today}) is already marked. You cannot mark
              attendance twice on the same day, or mark past/future dates.
            </div>
          ) : (
            <form
              onSubmit={handleCheckIn}
              className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
            >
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
                <option value="Day + Night">Day + Night</option>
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

            {isDailyWage && (
              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  Work Mode
                </label>
                <select
                  value={workMode}
                  onChange={(e) => setWorkMode(e.target.value as DbWorkMode)}
                  className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground"
                >
                  <option value="Operational">
                    Operational ({formatINR(opRate)})
                  </option>
                  <option value="Non-Operational">
                    Non-Operational ({formatINR(nonOpRate)})
                  </option>
                </select>
              </div>
            )}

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

            <div className="sm:col-span-2 lg:col-span-3">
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

            <div className="flex items-center pt-4">
              <label className="flex items-center gap-2.5 text-sm font-medium text-foreground cursor-pointer">
                <input
                  type="checkbox"
                  checked={bikeBrought}
                  onChange={(e) => setBikeBrought(e.target.checked)}
                  className="h-4 w-4 rounded border-border accent-brand"
                />
                <Bike className="h-4 w-4 text-violet-700" />
                <span>Bike Brought Today</span>
              </label>
            </div>

            <div className="sm:col-span-2 lg:col-span-4">
              <Button type="submit" disabled={submitting} className="w-full sm:w-auto">
                {submitting
                  ? "Capturing GPS & Checking In..."
                  : "Check In & Mark Attendance"}
              </Button>
            </div>
          </form>
          )}
        </CardContent>
      </Card>

      {/* Monthly Attendance History */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Attendance History</CardTitle>
            <CardDescription>
              Date-wise check-in, check-out, GPS status, and earnings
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
