"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Bike,
  CalendarDays,
  CheckCircle2,
  Clock,
  MapPin,
  Moon,
  Pencil,
  Plus,
  RefreshCw,
  Sun,
  UserCheck,
  UserX,
} from "lucide-react";
import {
  Badge,
  Button,
  DataTable,
  PageHeader,
  SearchFilterBar,
  StatCard,
  type Column,
} from "@/components/ui";
import { AttendanceFormModal } from "@/components/attendance/AttendanceFormModal";
import { formatGpsLocation } from "@/lib/location/gps";
import { createClient } from "@/lib/supabase/client";
import type {
  AttendanceBookingOption,
  AttendanceEmployeeOption,
  AttendanceFormValues,
  DbAttendanceRecord,
  MonthlyAttendanceSummary,
} from "@/types/attendance";

function getMonthBounds(monthStr: string): { start: string; end: string } {
  const [yStr, mStr] = monthStr.split("-");
  const year = Number(yStr);
  const month = Number(mStr);
  const lastDay = new Date(year, month, 0).getDate();
  return {
    start: `${monthStr}-01`,
    end: `${monthStr}-${String(lastDay).padStart(2, "0")}`,
  };
}

function combineDateAndTime(dateStr: string, timeStr: string): string | null {
  if (!timeStr) return null;
  const dt = new Date(`${dateStr}T${timeStr}:00`);
  if (Number.isNaN(dt.getTime())) return null;
  return dt.toISOString();
}

function formatTimeDisplay(isoString: string | null): string {
  if (!isoString) return "—";
  const dt = new Date(isoString);
  if (Number.isNaN(dt.getTime())) return "—";
  return dt.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

function AttendanceContent() {
  const todayStr = new Date().toISOString().slice(0, 10);
  const currentMonthStr = todayStr.slice(0, 7);

  const [selectedMonth, setSelectedMonth] = useState(currentMonthStr);
  const [selectedDate, setSelectedDate] = useState("");
  const [dutyFilter, setDutyFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState<"records" | "summary">("records");

  const [records, setRecords] = useState<DbAttendanceRecord[]>([]);
  const [employees, setEmployees] = useState<AttendanceEmployeeOption[]>([]);
  const [bookings, setBookings] = useState<AttendanceBookingOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"create" | "edit">("create");
  const [editingRecord, setEditingRecord] =
    useState<DbAttendanceRecord | null>(null);
  const [quickMarks, setQuickMarks] = useState<
    Record<
      string,
      {
        status: "Present" | "Absent" | "Half Day";
        duty_slot: "Day" | "Night" | "Day + Night";
      }
    >
  >({});
  const [savingQuick, setSavingQuick] = useState(false);

  const loadData = useCallback(async (monthStr: string) => {
    const supabase = createClient();
    const { start, end } = getMonthBounds(monthStr);

    const [attRes, empRes, bkRes] = await Promise.all([
      supabase
        .from("attendance_records")
        .select(
          "*, employee:employees(id, employee_code, full_name), booking:bookings(id, booking_code, event_title, venue)"
        )
        .gte("attendance_date", start)
        .lte("attendance_date", end)
        .order("attendance_date", { ascending: false })
        .order("duty_slot", { ascending: true }),
      supabase
        .from("employees")
        .select(
          "id, employee_code, full_name, status, employee_type, daily_wage, non_operational_daily_wage"
        )
        .order("full_name", { ascending: true }),
      supabase
        .from("bookings")
        .select("id, booking_code, event_title, venue, event_date")
        .order("event_date", { ascending: false })
        .limit(50),
    ]);

    if (attRes.error) throw new Error(attRes.error.message);
    if (empRes.error) throw new Error(empRes.error.message);
    if (bkRes.error) throw new Error(bkRes.error.message);

    return {
      records: (attRes.data ?? []) as DbAttendanceRecord[],
      employees: (empRes.data ?? []) as AttendanceEmployeeOption[],
      bookings: (bkRes.data ?? []) as AttendanceBookingOption[],
    };
  }, []);

  const refreshData = useCallback(
    async (monthStr = selectedMonth) => {
      setLoading(true);
      setError(null);
      try {
        const result = await loadData(monthStr);
        setRecords(result.records);
        setEmployees(result.employees);
        setBookings(result.bookings);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Failed to load attendance records."
        );
      } finally {
        setLoading(false);
      }
    },
    [loadData, selectedMonth]
  );

  useEffect(() => {
    let cancelled = false;
    loadData(selectedMonth)
      .then((result) => {
        if (!cancelled) {
          setRecords(result.records);
          setEmployees(result.employees);
          setBookings(result.bookings);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Failed to load attendance records."
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [loadData, selectedMonth]);

  const showSuccess = (msg: string) => {
    setSuccessMessage(msg);
    setTimeout(() => {
      setSuccessMessage((curr) => (curr === msg ? null : curr));
    }, 4000);
  };

  const handleMonthChange = (nextMonth: string) => {
    setSelectedMonth(nextMonth);
    if (selectedDate && !selectedDate.startsWith(nextMonth)) {
      setSelectedDate("");
    }
  };

  const handleModalSubmit = async (values: AttendanceFormValues) => {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      throw new Error("Admin session expired. Please sign in again.");
    }

    const checkInIso = combineDateAndTime(
      values.attendance_date,
      values.check_in_time
    );
    const checkOutIso = combineDateAndTime(
      values.attendance_date,
      values.check_out_time
    );

    const emp = employees.find((e) => e.id === values.employee_id);
    let computedDailyEarning = 0;
    if (emp?.employee_type === "Daily Wages" && values.status !== "Absent") {
      const baseRate =
        values.work_mode === "Non-Operational"
          ? Number(emp.non_operational_daily_wage ?? emp.daily_wage ?? 0)
          : Number(emp.daily_wage ?? 0);
      computedDailyEarning =
        values.status === "Half Day" ? Math.round(baseRate * 0.5 * 100) / 100 : baseRate;
    }

    if (modalMode === "create") {
      const yesterdayStr = new Date(Date.now() - 86_400_000)
        .toISOString()
        .slice(0, 10);
      if (
        values.attendance_date < yesterdayStr ||
        values.attendance_date > todayStr
      ) {
        throw new Error(
          `Only today (${todayStr}) or yesterday (${yesterdayStr}) attendance can be marked.`
        );
      }

      const duplicate = records.some(
        (r) =>
          r.employee_id === values.employee_id &&
          r.attendance_date === values.attendance_date
      );

      if (duplicate) {
        throw new Error(
          `Attendance already exists for this employee on ${values.attendance_date}. Only one attendance per day is allowed — use Correct instead.`
        );
      }

      const { error: insertError } = await supabase
        .from("attendance_records")
        .insert({
          employee_id: values.employee_id,
          attendance_date: values.attendance_date,
          duty_slot: values.duty_slot,
          status: values.status,
          work_mode: values.work_mode,
          daily_earning: computedDailyEarning,
          bike_brought: values.bike_brought,
          check_in_time: checkInIso,
          check_out_time: checkOutIso,
          booking_id: values.booking_id || null,
          marked_by: user.id,
          remarks: values.remarks.trim() || null,
        });

      if (insertError) {
        if (insertError.code === "23505") {
          throw new Error(
            "Duplicate attendance: this employee already has a record for this date and duty slot."
          );
        }
        throw new Error(insertError.message);
      }

      setModalOpen(false);
      await refreshData(values.attendance_date.slice(0, 7));
      if (!values.attendance_date.startsWith(selectedMonth)) {
        setSelectedMonth(values.attendance_date.slice(0, 7));
      }
      showSuccess("Attendance marked successfully.");
      return;
    }

    if (!editingRecord) {
      throw new Error("No attendance record selected for correction.");
    }

    const { error: updateError } = await supabase
      .from("attendance_records")
      .update({
        status: values.status,
        work_mode: values.work_mode,
        daily_earning: computedDailyEarning,
        bike_brought: values.bike_brought,
        check_in_time: checkInIso,
        check_out_time: checkOutIso,
        booking_id: values.booking_id || null,
        remarks: values.remarks.trim() || null,
        corrected_by: user.id,
        corrected_at: new Date().toISOString(),
      })
      .eq("id", editingRecord.id);

    if (updateError) {
      throw new Error(updateError.message);
    }

    setModalOpen(false);
    setEditingRecord(null);
    await refreshData();
    showSuccess("Attendance correction saved with audit timestamp.");
  };

  const filteredRecords = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records.filter((rec) => {
      const matchesDate = !selectedDate || rec.attendance_date === selectedDate;
      const matchesDuty = dutyFilter === "ALL" || rec.duty_slot === dutyFilter;
      const matchesStatus =
        statusFilter === "ALL" || rec.status === statusFilter;
      const matchesSearch =
        !q ||
        (rec.employee?.full_name ?? "").toLowerCase().includes(q) ||
        (rec.booking?.venue ?? "").toLowerCase().includes(q) ||
        (rec.booking?.event_title ?? "").toLowerCase().includes(q) ||
        (rec.remarks ?? "").toLowerCase().includes(q);
      return matchesDate && matchesDuty && matchesStatus && matchesSearch;
    });
  }, [records, selectedDate, dutyFilter, statusFilter, search]);

  const monthlySummary = useMemo<MonthlyAttendanceSummary[]>(() => {
    const map = new Map<string, MonthlyAttendanceSummary>();

    for (const emp of employees) {
      map.set(emp.id, {
        employeeId: emp.id,
        employeeCode: emp.employee_code,
        employeeName: emp.full_name,
        presentCount: 0,
        halfDayCount: 0,
        absentCount: 0,
        dayDuties: 0,
        nightDuties: 0,
        workingDays: 0,
      });
    }

    for (const rec of records) {
      const existing = map.get(rec.employee_id) ?? {
        employeeId: rec.employee_id,
        employeeCode: rec.employee?.employee_code ?? "—",
        employeeName: rec.employee?.full_name ?? "Unknown",
        presentCount: 0,
        halfDayCount: 0,
        absentCount: 0,
        dayDuties: 0,
        nightDuties: 0,
        workingDays: 0,
      };

      if (rec.status === "Present") {
        existing.presentCount += 1;
        existing.workingDays += 1;
      } else if (rec.status === "Half Day") {
        existing.halfDayCount += 1;
        existing.workingDays += 0.5;
      } else {
        existing.absentCount += 1;
      }

      if (rec.status !== "Absent") {
        if (rec.duty_slot === "Day") existing.dayDuties += 1;
        if (rec.duty_slot === "Night") existing.nightDuties += 1;
      }

      map.set(rec.employee_id, existing);
    }

    const q = search.trim().toLowerCase();
    return Array.from(map.values()).filter(
      (s) => !q || s.employeeName.toLowerCase().includes(q)
    );
  }, [employees, records, search]);

  const handleQuickSave = async () => {
    const entries = Object.entries(quickMarks);
    if (entries.length === 0) {
      setError("Tap Present, Absent, or Half Day for at least one staff member.");
      return;
    }

    setSavingQuick(true);
    setError(null);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Admin session expired.");

      const rowsToInsert = entries.map(([empId, choice]) => {
        const emp = employees.find((e) => e.id === empId);
        let dailyEarning = 0;
        if (emp?.employee_type === "Daily Wages" && choice.status !== "Absent") {
          const base = Number(emp.daily_wage ?? 0);
          dailyEarning =
            choice.status === "Half Day" ? Math.round(base * 0.5 * 100) / 100 : base;
        }
        return {
          employee_id: empId,
          attendance_date: todayStr,
          duty_slot: choice.duty_slot,
          status: choice.status,
          work_mode: "Operational",
          daily_earning: dailyEarning,
          bike_brought: false,
          check_in_time:
            choice.status === "Absent" ? null : new Date().toISOString(),
          marked_by: user.id,
        };
      });

      const { error: insertErr } = await supabase
        .from("attendance_records")
        .insert(rowsToInsert);
      if (insertErr) throw new Error(insertErr.message);

      setQuickMarks({});
      await refreshData();
      showSuccess(`Saved attendance for ${rowsToInsert.length} staff member(s).`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save quick attendance."
      );
    } finally {
      setSavingQuick(false);
    }
  };

  const activeEmployees = useMemo(
    () => employees.filter((e) => e.status === "Active"),
    [employees]
  );

  const todayRecordByEmp = useMemo(() => {
    const map = new Map<string, DbAttendanceRecord>();
    for (const r of records) {
      if (r.attendance_date === todayStr) {
        map.set(r.employee_id, r);
      }
    }
    return map;
  }, [records, todayStr]);

  const presentCount = filteredRecords.filter(
    (r) => r.status === "Present"
  ).length;
  const halfDayCount = filteredRecords.filter(
    (r) => r.status === "Half Day"
  ).length;
  const absentCount = filteredRecords.filter(
    (r) => r.status === "Absent"
  ).length;

  const recordColumns: Column<DbAttendanceRecord>[] = [
    {
      key: "employee",
      header: "Staff Member",
      render: (rec) => (
        <div className="space-y-1">
          <p className="font-semibold text-foreground">
            {rec.employee?.full_name ?? "Unknown"}
          </p>
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant={rec.work_mode === "Non-Operational" ? "warning" : "default"}>
              {rec.work_mode ?? "Operational"}
            </Badge>
            {rec.bike_brought && (
              <Badge variant="info">
                <Bike className="h-3 w-3" />
                Bike
              </Badge>
            )}
            {Number(rec.daily_earning ?? 0) > 0 && (
              <span className="font-mono text-xs font-medium text-emerald-700">
                ₹{Number(rec.daily_earning).toLocaleString("en-IN")}
              </span>
            )}
          </div>
        </div>
      ),
    },
    {
      key: "date",
      header: "Date & Duty",
      render: (rec) => (
        <div className="space-y-1">
          <p className="font-mono text-xs text-foreground">
            {rec.attendance_date}
          </p>
          <Badge variant={rec.duty_slot === "Day" ? "info" : "purple"}>
            {rec.duty_slot === "Day" ? (
              <Sun className="h-3 w-3" />
            ) : (
              <Moon className="h-3 w-3" />
            )}
            {rec.duty_slot} Duty
          </Badge>
        </div>
      ),
    },
    {
      key: "times",
      header: "Check In / Out & GPS",
      render: (rec) => (
        <div className="space-y-1 text-xs text-muted-foreground">
          <p className="font-mono">
            In: {formatTimeDisplay(rec.check_in_time)}
            <span className="ml-1.5 inline-flex items-center gap-0.5 text-[11px]">
              <MapPin className="h-3 w-3 text-violet-500" />
              {formatGpsLocation(
                rec.check_in_lat,
                rec.check_in_lng,
                rec.check_in_location_status
              )}
            </span>
          </p>
          <p className="font-mono">
            Out: {formatTimeDisplay(rec.check_out_time)}
            {rec.check_out_time && (
              <span className="ml-1.5 inline-flex items-center gap-0.5 text-[11px]">
                <MapPin className="h-3 w-3 text-emerald-500" />
                {formatGpsLocation(
                  rec.check_out_lat,
                  rec.check_out_lng,
                  rec.check_out_location_status
                )}
              </span>
            )}
          </p>
        </div>
      ),
    },
    {
      key: "booking",
      header: "Booking / Remarks",
      render: (rec) => (
        <div className="max-w-[220px] space-y-0.5 text-xs">
          {rec.booking ? (
            <p className="truncate font-medium text-violet-700">
              {rec.booking.event_title} · {rec.booking.venue}
            </p>
          ) : (
            <p className="text-muted-foreground">Godown / General Duty</p>
          )}
          {rec.remarks && (
            <p className="truncate text-muted-foreground">{rec.remarks}</p>
          )}
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      align: "center",
      render: (rec) => (
        <div className="flex flex-col items-center gap-1">
          <Badge
            variant={
              rec.status === "Present"
                ? "success"
                : rec.status === "Half Day"
                  ? "warning"
                  : "danger"
            }
          >
            {rec.status}
          </Badge>
          {rec.corrected_at && (
            <span className="text-[10px] text-muted-foreground">Corrected</span>
          )}
        </div>
      ),
    },
    {
      key: "action",
      header: "Action",
      align: "right",
      render: (rec) => (
        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            setModalMode("edit");
            setEditingRecord(rec);
            setModalOpen(true);
          }}
        >
          <Pencil className="h-3.5 w-3.5" />
          Correct
        </Button>
      ),
    },
  ];

  const summaryColumns: Column<MonthlyAttendanceSummary>[] = [
    {
      key: "employee",
      header: "Staff Member",
      render: (s) => (
        <p className="font-semibold text-foreground">{s.employeeName}</p>
      ),
    },
    {
      key: "present",
      header: "Present",
      align: "center",
      render: (s) => <Badge variant="success">{s.presentCount}</Badge>,
    },
    {
      key: "halfDay",
      header: "Half Day",
      align: "center",
      render: (s) => <Badge variant="warning">{s.halfDayCount}</Badge>,
    },
    {
      key: "absent",
      header: "Absent",
      align: "center",
      render: (s) => <Badge variant="danger">{s.absentCount}</Badge>,
    },
    {
      key: "day",
      header: "Day Duties",
      align: "center",
      render: (s) => (
        <span className="font-mono text-xs text-sky-700">{s.dayDuties}</span>
      ),
    },
    {
      key: "night",
      header: "Night Duties",
      align: "center",
      render: (s) => (
        <span className="font-mono text-xs text-violet-700">
          {s.nightDuties}
        </span>
      ),
    },
    {
      key: "workingDays",
      header: "Working Days",
      align: "right",
      render: (s) => (
        <span className="font-bold text-foreground">{s.workingDays}</span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Attendance"
        description="Track Day & Night duty attendance, make Admin corrections, and review monthly employee summaries."
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void refreshData()}
              disabled={loading}
            >
              <RefreshCw
                className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
              />
              Refresh
            </Button>
            <Button
              size="sm"
              onClick={() => {
                setModalMode("create");
                setEditingRecord(null);
                setModalOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Mark Attendance
            </Button>
          </>
        }
      />

      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-sm text-rose-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      {successMessage && (
        <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-sm text-emerald-800">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
          <span>{successMessage}</span>
        </div>
      )}

      <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
        <StatCard
          label="Present"
          value={presentCount}
          subtitle="Filtered entries"
          icon={UserCheck}
          tone="emerald"
        />
        <StatCard
          label="Half Day"
          value={halfDayCount}
          subtitle="0.5 day each"
          icon={Clock}
          tone="amber"
        />
        <StatCard
          label="Absent"
          value={absentCount}
          subtitle="Marked absent"
          icon={UserX}
          tone="rose"
        />
      </div>

      {/* 1-Tap Quick Today Attendance (Matches Mobile App Design) */}
      <div className="space-y-3 rounded-2xl border border-amber-500/40 bg-surface/95 p-4 shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-white">
              Employee Attendance ({todayStr})
            </h2>
            <p className="text-xs text-muted-foreground">
              Tap Present, Absent, or Half Day &amp; save (1 entry per day)
            </p>
          </div>
          <Badge variant="purple">
            Total Active: {activeEmployees.length}
          </Badge>
        </div>

        {activeEmployees.length === 0 ? (
          <p className="py-4 text-center text-xs text-muted-foreground">
            No active employees found.
          </p>
        ) : (
          <div className="space-y-2.5">
            {activeEmployees.map((emp) => {
              const existingToday = todayRecordByEmp.get(emp.id);
              const selected = quickMarks[emp.id];

              return (
                <div
                  key={emp.id}
                  className="flex flex-col gap-2.5 rounded-xl border border-amber-500/30 bg-surface-elevated/80 p-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-white">
                      {emp.full_name}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {emp.employee_type ?? "Staff"}
                    </p>
                  </div>

                  {existingToday ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        variant={
                          existingToday.status === "Present"
                            ? "success"
                            : existingToday.status === "Half Day"
                              ? "warning"
                              : "danger"
                        }
                      >
                        {existingToday.status} ({existingToday.duty_slot})
                      </Badge>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          setModalMode("edit");
                          setEditingRecord(existingToday);
                          setModalOpen(true);
                        }}
                      >
                        <Pencil className="h-3 w-3" />
                        Correct
                      </Button>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setQuickMarks((prev) => ({
                            ...prev,
                            [emp.id]: {
                              status: "Present",
                              duty_slot: prev[emp.id]?.duty_slot ?? "Day",
                            },
                          }))
                        }
                        className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                          selected?.status === "Present"
                            ? "border-emerald-400 bg-emerald-500 text-zinc-950"
                            : "border-emerald-500/45 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20"
                        }`}
                      >
                        ✓ Present
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setQuickMarks((prev) => ({
                            ...prev,
                            [emp.id]: {
                              status: "Absent",
                              duty_slot: prev[emp.id]?.duty_slot ?? "Day",
                            },
                          }))
                        }
                        className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                          selected?.status === "Absent"
                            ? "border-rose-400 bg-rose-500 text-white"
                            : "border-rose-500/45 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20"
                        }`}
                      >
                        ✕ Absent
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setQuickMarks((prev) => ({
                            ...prev,
                            [emp.id]: {
                              status: "Half Day",
                              duty_slot: prev[emp.id]?.duty_slot ?? "Day",
                            },
                          }))
                        }
                        className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                          selected?.status === "Half Day"
                            ? "border-amber-400 bg-amber-400 text-zinc-950"
                            : "border-amber-500/45 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20"
                        }`}
                      >
                        ◐ Half Day
                      </button>
                      {selected && (
                        <select
                          value={selected.duty_slot}
                          onChange={(e) =>
                            setQuickMarks((prev) => ({
                              ...prev,
                              [emp.id]: {
                                ...prev[emp.id],
                                duty_slot: e.target.value as
                                  | "Day"
                                  | "Night"
                                  | "Day + Night",
                              },
                            }))
                          }
                          className="h-8 rounded-lg border border-amber-500/40 bg-surface px-2 text-xs text-white"
                        >
                          <option value="Day">Day</option>
                          <option value="Night">Night</option>
                          <option value="Day + Night">Day + Night</option>
                        </select>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {Object.keys(quickMarks).length > 0 && (
          <Button
            onClick={() => void handleQuickSave()}
            disabled={savingQuick}
            size="lg"
            className="w-full"
          >
            {savingQuick
              ? "Saving Attendance..."
              : `Save Attendance (${Object.keys(quickMarks).length})`}
          </Button>
        )}
      </div>

      {/* View Switcher + Date / Month / Duty Filters */}
      <div className="flex flex-col gap-3 rounded-xl border border-border bg-surface/95 p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant={activeTab === "records" ? "primary" : "secondary"}
            size="sm"
            onClick={() => setActiveTab("records")}
          >
            Attendance Log ({filteredRecords.length})
          </Button>
          <Button
            variant={activeTab === "summary" ? "primary" : "secondary"}
            size="sm"
            onClick={() => setActiveTab("summary")}
          >
            <CalendarDays className="h-3.5 w-3.5" />
            Monthly Summary ({selectedMonth})
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-muted-foreground">Month:</span>
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => handleMonthChange(e.target.value)}
              className="h-9 rounded-lg border border-border bg-surface-elevated px-2.5 text-xs text-foreground focus:border-brand focus:outline-none"
            />
          </div>

          {activeTab === "records" && (
            <>
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-muted-foreground">Date:</span>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="h-9 rounded-lg border border-border bg-surface-elevated px-2.5 text-xs text-foreground focus:border-brand focus:outline-none"
                />
                {selectedDate && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setSelectedDate("")}
                  >
                    Clear
                  </Button>
                )}
              </div>

              <select
                value={dutyFilter}
                onChange={(e) => setDutyFilter(e.target.value)}
                className="h-9 rounded-lg border border-border bg-surface-elevated px-2.5 text-xs text-foreground focus:border-brand focus:outline-none"
              >
                <option value="ALL">All Duties</option>
                <option value="Day">Day Duty</option>
                <option value="Night">Night Duty</option>
                <option value="Day + Night">Day + Night Duty</option>
              </select>
            </>
          )}
        </div>
      </div>

      <SearchFilterBar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search staff, booking venue, or remarks..."
        filterValue={activeTab === "records" ? statusFilter : undefined}
        onFilterChange={
          activeTab === "records" ? setStatusFilter : undefined
        }
        filterOptions={
          activeTab === "records"
            ? [
                { label: "All", value: "ALL" },
                { label: "Present", value: "Present" },
                { label: "Half Day", value: "Half Day" },
                { label: "Absent", value: "Absent" },
              ]
            : undefined
        }
      />

      {loading ? (
        <div className="flex items-center justify-center rounded-xl border border-border bg-surface/95 py-16 text-sm text-muted-foreground">
          Loading attendance records from Supabase...
        </div>
      ) : activeTab === "records" ? (
        <DataTable
          columns={recordColumns}
          data={filteredRecords}
          keyExtractor={(r) => r.id}
          emptyMessage="No attendance records match the selected month, date, or filters."
        />
      ) : (
        <DataTable
          columns={summaryColumns}
          data={monthlySummary}
          keyExtractor={(s) => s.employeeId}
          emptyMessage="No employee attendance summary available for this month."
        />
      )}

      {modalOpen && (
        <AttendanceFormModal
          key={`${modalMode}-${editingRecord?.id ?? "new"}`}
          open={modalOpen}
          mode={modalMode}
          initialRecord={editingRecord}
          defaultDate={selectedDate || todayStr}
          employees={employees}
          bookings={bookings}
          onClose={() => {
            setModalOpen(false);
            setEditingRecord(null);
          }}
          onSubmit={handleModalSubmit}
        />
      )}
    </div>
  );
}

export default function AttendancePage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center rounded-xl border border-border bg-surface/95 py-16 text-sm text-muted-foreground">
          Loading attendance module...
        </div>
      }
    >
      <AttendanceContent />
    </Suspense>
  );
}
