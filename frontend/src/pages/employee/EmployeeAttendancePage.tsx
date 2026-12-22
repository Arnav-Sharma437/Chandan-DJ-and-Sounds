import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle, Bike, CheckCircle2, LogOut as CheckOutIcon, MapPin, Moon, Plus } from "lucide-react";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { captureBrowserGps, formatGpsLocation } from "@/lib/location/gps";
import { formatINR } from "@/lib/format";
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, DataTable, PageHeader, type Column } from "@/components/ui";
import type { DbAttendanceRecord, DbAttendanceStatus, DbDutySlot, DbWorkMode } from "@/types/attendance";
import type { EmployeeSafeAssignedBooking } from "@/types/booking";

export function EmployeeAttendancePage() {
  const { employee } = useAuth();
  const today = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const yesterday = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return d.toISOString().slice(0, 10);
  }, []);

  const [targetDate, setTargetDate] = useState(today);
  const [records, setRecords] = useState<DbAttendanceRecord[]>([]);
  const [bookings, setBookings] = useState<EmployeeSafeAssignedBooking[]>([]);
  const [dutySlot, setDutySlot] = useState<DbDutySlot>("Day");
  const [status, setStatus] = useState<DbAttendanceStatus>("Present");
  const [workMode, setWorkMode] = useState<DbWorkMode>("Operational");
  const [bikeBrought, setBikeBrought] = useState(false);
  const [bookingId, setBookingId] = useState("");
  const [remarks, setRemarks] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const load = useCallback(async () => {
    const month = today.slice(0, 7);
    const [attRes, bkRes] = await Promise.all([
      apiRequest<{ records: DbAttendanceRecord[] }>(`/api/attendance?month=${month}`),
      apiRequest<{ bookings: EmployeeSafeAssignedBooking[] }>("/api/employee/bookings"),
    ]);
    setRecords(attRes.records);
    setBookings(bkRes.bookings);
  }, [today]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      const gps = await captureBrowserGps();
      await apiRequest("/api/employee/attendance/check-in", {
        method: "POST",
        body: JSON.stringify({
          attendance_date: targetDate,
          duty_slot: dutySlot,
          status,
          work_mode: workMode,
          bike_brought: bikeBrought,
          booking_id: bookingId || null,
          lat: gps.lat,
          lng: gps.lng,
          location_status: gps.status,
          remarks: remarks.trim() || null,
        }),
      });
      setSuccess(`Attendance marked for ${targetDate} (${gps.status}).`);
      setRemarks("");
      setBikeBrought(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to mark attendance.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCheckOut = async (rec: DbAttendanceRecord) => {
    setError(null);
    setSuccess(null);
    try {
      const gps = await captureBrowserGps();
      await apiRequest(`/api/employee/attendance/${rec.id}/check-out`, {
        method: "POST",
        body: JSON.stringify({ lat: gps.lat, lng: gps.lng, location_status: gps.status }),
      });
      setSuccess(`Checked out (${gps.status}).`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Check-out failed.");
    }
  };

  const handleAddNight = async (rec: DbAttendanceRecord) => {
    setError(null);
    setSuccess(null);
    try {
      await apiRequest(`/api/employee/attendance/${rec.id}/add-night`, { method: "POST" });
      setSuccess(`Added Night Duty to ${rec.attendance_date} (now Day + Night).`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add night duty.");
    }
  };

  const alreadyMarked = records.some((r) => r.attendance_date === targetDate);
  const canUpgradeDay = records.filter((r) => (r.attendance_date === today || r.attendance_date === yesterday) && r.duty_slot === "Day" && r.status !== "Absent");

  const columns: Column<DbAttendanceRecord>[] = [
    {
      key: "date",
      header: "Date",
      render: (r) => (
        <div>
          <p className="font-mono text-xs text-white">{r.attendance_date}</p>
          <Badge variant="purple">{r.duty_slot}</Badge>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (r) => (
        <div>
          <Badge variant={r.status === "Present" ? "success" : r.status === "Half Day" ? "warning" : "danger"}>{r.status}</Badge>
          {employee?.employee_type === "Daily Wages" && (
            <p className="text-xs font-semibold text-emerald-400 mt-1">{formatINR(Number(r.daily_earning))}</p>
          )}
        </div>
      ),
    },
    {
      key: "gps",
      header: "GPS",
      render: (r) => (
        <span className="flex items-center gap-1 text-xs text-muted-foreground">
          <MapPin className="h-3 w-3 text-amber-400" />
          {formatGpsLocation(r.check_in_lat, r.check_in_lng, r.check_in_location_status)}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (r) => (
        <div className="flex flex-wrap justify-end gap-1.5">
          {(r.attendance_date === today || r.attendance_date === yesterday) && r.duty_slot === "Day" && r.status !== "Absent" && (
            <Button size="sm" variant="secondary" onClick={() => void handleAddNight(r)}>
              <Moon className="h-3.5 w-3.5 text-amber-400" /> + Night
            </Button>
          )}
          {r.check_in_time && !r.check_out_time && (
            <Button size="sm" variant="secondary" onClick={() => void handleCheckOut(r)}>
              <CheckOutIcon className="h-3.5 w-3.5" /> Check-out
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="My Attendance" description="Mark Today or Yesterday attendance (1 per day) with automatic GPS and daily earning sync." />

      {error && <div className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-sm text-rose-300"><AlertCircle className="h-4 w-4" />{error}</div>}
      {success && <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-sm text-emerald-300"><CheckCircle2 className="h-4 w-4" />{success}</div>}

      {canUpgradeDay.length > 0 && (
        <Card className="border-amber-500/45 bg-amber-500/10">
          <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-bold text-white">Extended to Night Shift? ({canUpgradeDay[0].attendance_date})</p>
              <p className="text-xs text-muted-foreground">Tap to add Night Duty to your Day shift.</p>
            </div>
            <Button size="sm" onClick={() => void handleAddNight(canUpgradeDay[0])}>
              <Moon className="h-4 w-4" /> Add Night Duty
            </Button>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2"><Plus className="h-4 w-4 text-amber-400" /> Mark Attendance ({targetDate})</CardTitle>
            <CardDescription>Today or Yesterday (1 day back, 1 entry per day).</CardDescription>
          </div>
          <div className="flex gap-2">
            <Button size="sm" variant={targetDate === today ? "primary" : "secondary"} onClick={() => setTargetDate(today)}>Today</Button>
            <Button size="sm" variant={targetDate === yesterday ? "primary" : "secondary"} onClick={() => setTargetDate(yesterday)}>Yesterday</Button>
          </div>
        </CardHeader>
        <CardContent>
          {alreadyMarked ? (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-300">
              Attendance for <strong>{targetDate}</strong> is already marked.
            </div>
          ) : (
            <form onSubmit={handleCheckIn} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <select value={dutySlot} onChange={(e) => setDutySlot(e.target.value as DbDutySlot)} className="h-10 rounded-lg border border-border bg-surface-elevated px-3 text-sm text-white">
                <option value="Day">Day Duty</option>
                <option value="Night">Night Duty</option>
                <option value="Day + Night">Day + Night</option>
              </select>
              <select value={status} onChange={(e) => setStatus(e.target.value as DbAttendanceStatus)} className="h-10 rounded-lg border border-border bg-surface-elevated px-3 text-sm text-white">
                <option value="Present">Present</option>
                <option value="Half Day">Half Day</option>
                <option value="Absent">Absent</option>
              </select>
              {employee?.employee_type === "Daily Wages" && (
                <select value={workMode} onChange={(e) => setWorkMode(e.target.value as DbWorkMode)} className="h-10 rounded-lg border border-border bg-surface-elevated px-3 text-sm text-white">
                  <option value="Operational">Operational (Full Wage)</option>
                  <option value="Non-Operational">Non-Operational</option>
                </select>
              )}
              <select value={bookingId} onChange={(e) => setBookingId(e.target.value)} className="h-10 rounded-lg border border-border bg-surface-elevated px-3 text-sm text-white">
                <option value="">Godown / General Duty</option>
                {bookings.map((b) => <option key={b.assignment_id} value={b.booking_id}>{b.event_date} — {b.venue}</option>)}
              </select>
              <input placeholder="Remarks (optional)" value={remarks} onChange={(e) => setRemarks(e.target.value)} className="h-10 rounded-lg border border-border bg-surface-elevated px-3 text-sm text-white sm:col-span-2" />
              <label className="flex items-center gap-2 text-sm text-white cursor-pointer">
                <input type="checkbox" checked={bikeBrought} onChange={(e) => setBikeBrought(e.target.checked)} className="h-4 w-4 accent-amber-400" />
                <Bike className="h-4 w-4 text-amber-400" /> Bike Brought Today (+₹40)
              </label>
              <div className="sm:col-span-2 lg:col-span-4">
                <Button type="submit" disabled={submitting}>{submitting ? "Capturing GPS & Saving..." : "Check In & Mark Attendance"}</Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>

      <DataTable columns={columns} data={records} keyExtractor={(r) => r.id} emptyMessage="No attendance records this month." />
    </div>
  );
}
