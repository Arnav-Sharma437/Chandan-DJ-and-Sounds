import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle, Bike, CheckCircle2, Clock, MapPin, RefreshCw, UserCheck, UserX } from "lucide-react";
import { apiRequest } from "@/lib/api";
import { formatGpsLocation } from "@/lib/location/gps";
import {
  Badge,
  Button,
  DataTable,
  PageHeader,
  SearchFilterBar,
  StatCard,
  type Column,
} from "@/components/ui";
import type { DbAttendanceRecord } from "@/types/attendance";
import type { DbEmployee } from "@/types/employee";

export function AttendancePage() {
  const todayStr = new Date().toISOString().slice(0, 10);
  const [selectedMonth, setSelectedMonth] = useState(todayStr.slice(0, 7));
  const [records, setRecords] = useState<DbAttendanceRecord[]>([]);
  const [employees, setEmployees] = useState<DbEmployee[]>([]);
  const [quickMarks, setQuickMarks] = useState<
    Record<string, { status: "Present" | "Absent" | "Half Day"; duty_slot: "Day" | "Night" | "Day + Night" }>
  >({});
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [attRes, empRes] = await Promise.all([
        apiRequest<{ records: DbAttendanceRecord[] }>(`/api/attendance?month=${selectedMonth}`),
        apiRequest<{ employees: DbEmployee[] }>("/api/admin/employees"),
      ]);
      setRecords(attRes.records);
      setEmployees(empRes.employees);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load attendance.");
    } finally {
      setLoading(false);
    }
  }, [selectedMonth]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleQuickSave = async () => {
    const entries = Object.entries(quickMarks);
    if (entries.length === 0) return;
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      for (const [empId, choice] of entries) {
        await apiRequest("/api/admin/attendance", {
          method: "POST",
          body: JSON.stringify({
            employee_id: empId,
            attendance_date: todayStr,
            duty_slot: choice.duty_slot,
            status: choice.status,
            work_mode: "Operational",
          }),
        });
      }
      setQuickMarks({});
      setSuccess(`Saved attendance for ${entries.length} employee(s).`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save attendance.");
    } finally {
      setSaving(false);
    }
  };

  const activeEmployees = useMemo(() => employees.filter((e) => e.status === "Active"), [employees]);
  const todayByEmp = useMemo(() => {
    const m = new Map<string, DbAttendanceRecord>();
    for (const r of records) if (r.attendance_date === todayStr) m.set(r.employee_id, r);
    return m;
  }, [records, todayStr]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records.filter((r) => {
      const matchS = statusFilter === "ALL" || r.status === statusFilter;
      const matchQ = !q || (r.employee?.full_name ?? "").toLowerCase().includes(q);
      return matchS && matchQ;
    });
  }, [records, search, statusFilter]);

  const columns: Column<DbAttendanceRecord>[] = [
    {
      key: "emp",
      header: "Staff Member",
      render: (r) => (
        <div>
          <p className="font-semibold text-white">{r.employee?.full_name ?? "Unknown"}</p>
          <div className="mt-1 flex flex-wrap gap-1">
            <Badge variant={r.work_mode === "Non-Operational" ? "warning" : "default"}>{r.work_mode}</Badge>
            {r.bike_brought && <Badge variant="info"><Bike className="h-3 w-3" /> Bike</Badge>}
          </div>
        </div>
      ),
    },
    {
      key: "date",
      header: "Date & Duty",
      render: (r) => (
        <div>
          <p className="font-mono text-xs text-white">{r.attendance_date}</p>
          <Badge variant="purple">{r.duty_slot}</Badge>
        </div>
      ),
    },
    {
      key: "gps",
      header: "Check-In / Out & GPS",
      render: (r) => (
        <div className="text-xs text-muted-foreground space-y-0.5">
          <p className="flex items-center gap-1">
            <MapPin className="h-3 w-3 text-amber-400" />
            {formatGpsLocation(r.check_in_lat, r.check_in_lng, r.check_in_location_status)}
          </p>
          {r.check_out_time && (
            <p className="flex items-center gap-1">
              <MapPin className="h-3 w-3 text-emerald-400" />
              {formatGpsLocation(r.check_out_lat, r.check_out_lng, r.check_out_location_status)}
            </p>
          )}
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      align: "center",
      render: (r) => (
        <Badge variant={r.status === "Present" ? "success" : r.status === "Half Day" ? "warning" : "danger"}>
          {r.status}
        </Badge>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Attendance"
        description="Tap Present, Absent, or Half Day to mark today's attendance and review monthly history."
        actions={
          <div className="flex items-center gap-2">
            <input type="month" value={selectedMonth} onChange={(e) => setSelectedMonth(e.target.value)} className="h-9 rounded-lg border border-border bg-surface-elevated px-2.5 text-xs text-white" />
            <Button variant="secondary" size="sm" onClick={() => void load()} disabled={loading}>
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Refresh
            </Button>
          </div>
        }
      />

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-sm text-rose-300">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {success && (
        <div className="flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-sm text-emerald-300">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      <div className="grid grid-cols-3 gap-3">
        <StatCard label="Present" value={filtered.filter((r) => r.status === "Present").length} icon={UserCheck} tone="emerald" />
        <StatCard label="Half Day" value={filtered.filter((r) => r.status === "Half Day").length} icon={Clock} tone="amber" />
        <StatCard label="Absent" value={filtered.filter((r) => r.status === "Absent").length} icon={UserX} tone="rose" />
      </div>

      <div className="space-y-3 rounded-2xl border border-amber-500/40 bg-surface/95 p-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-white">Employee Attendance ({todayStr})</h2>
          <Badge variant="purple">Total: {activeEmployees.length}</Badge>
        </div>
        <div className="space-y-2.5">
          {activeEmployees.map((emp) => {
            const existing = todayByEmp.get(emp.id);
            const selected = quickMarks[emp.id];
            return (
              <div key={emp.id} className="flex flex-col gap-2 rounded-xl border border-amber-500/30 bg-surface-elevated p-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-semibold text-white">{emp.full_name}</p>
                  <p className="text-[11px] text-muted-foreground">{emp.employee_type}</p>
                </div>
                {existing ? (
                  <Badge variant={existing.status === "Present" ? "success" : existing.status === "Half Day" ? "warning" : "danger"}>
                    {existing.status} ({existing.duty_slot})
                  </Badge>
                ) : (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(["Present", "Absent", "Half Day"] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() =>
                          setQuickMarks((prev) => ({
                            ...prev,
                            [emp.id]: { status: st, duty_slot: prev[emp.id]?.duty_slot ?? "Day" },
                          }))
                        }
                        className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
                          selected?.status === st
                            ? st === "Present"
                              ? "border-emerald-400 bg-emerald-500 text-zinc-950"
                              : st === "Absent"
                                ? "border-rose-400 bg-rose-500 text-white"
                                : "border-amber-400 bg-amber-400 text-zinc-950"
                            : "border-border bg-surface text-muted-foreground"
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
        {Object.keys(quickMarks).length > 0 && (
          <Button onClick={() => void handleQuickSave()} disabled={saving} className="w-full">
            {saving ? "Saving..." : `Save Attendance (${Object.keys(quickMarks).length})`}
          </Button>
        )}
      </div>

      <SearchFilterBar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search staff member..."
        filterValue={statusFilter}
        onFilterChange={setStatusFilter}
        filterOptions={[
          { label: "All", value: "ALL" },
          { label: "Present", value: "Present" },
          { label: "Half Day", value: "Half Day" },
          { label: "Absent", value: "Absent" },
        ]}
      />

      <DataTable columns={columns} data={filtered} keyExtractor={(r) => r.id} emptyMessage="No attendance records." />
    </div>
  );
}
