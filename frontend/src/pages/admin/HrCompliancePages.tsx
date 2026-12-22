import React, { useCallback, useEffect, useState } from "react";
import { Bell, Check, Download, FileSpreadsheet, Plus, RefreshCw, ScrollText, Settings, ShieldAlert, Wrench, X } from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";
import { apiRequest } from "@/lib/api";
import { formatINR } from "@/lib/format";
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, DataTable, PageHeader, type Column } from "@/components/ui";
import type { DbEmployee } from "@/types/employee";
import type { DbLeaveRequest, DbNotification, DbRuleAcceptance, DbRulePolicy, DbTaskCategory, DbTaskPriority, DbTaskStatus, DbUniformFine } from "@/types/operations";

export function LeaveManagementPage() {
  const [leaves, setLeaves] = useState<DbLeaveRequest[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await apiRequest<{ leaves: DbLeaveRequest[] }>("/api/leaves");
      setLeaves(res.leaves);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load leaves.");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleReview = async (id: string, decision: "Approved" | "Rejected", isPaid = false) => {
    try {
      await apiRequest(`/api/admin/leaves/${id}/review`, {
        method: "PATCH",
        body: JSON.stringify({ decision, is_paid_leave: isPaid, notified_owner_by_phone: true }),
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to review leave.");
    }
  };

  const columns: Column<DbLeaveRequest>[] = [
    { key: "emp", header: "Staff", render: (r) => <span className="font-semibold text-white">{r.employee?.full_name ?? "Staff"}</span> },
    { key: "dates", header: "Dates", render: (r) => <span className="text-xs text-white">{r.from_date} → {r.to_date} ({r.days_count}d)</span> },
    { key: "reason", header: "Reason", render: (r) => <span className="text-xs text-muted-foreground">{r.reason}</span> },
    { key: "status", header: "Status", render: (r) => <Badge variant={r.status === "Approved" ? "success" : r.status === "Rejected" ? "danger" : "warning"}>{r.status}{r.is_paid_leave ? " (Paid)" : ""}</Badge> },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (r) =>
        r.status === "Pending" ? (
          <div className="inline-flex gap-1.5">
            <Button size="sm" variant="secondary" onClick={() => void handleReview(r.id, "Approved", true)} className="text-emerald-400">
              <Check className="h-3.5 w-3.5" /> Paid
            </Button>
            <Button size="sm" variant="secondary" onClick={() => void handleReview(r.id, "Approved", false)}>
              Unpaid
            </Button>
            <Button size="sm" variant="ghost" onClick={() => void handleReview(r.id, "Rejected", false)} className="text-rose-400">
              <X className="h-3.5 w-3.5" />
            </Button>
          </div>
        ) : (
          <span className="text-xs text-muted-foreground">Reviewed</span>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Leave Management" description="Max 3 paid leaves/month (no carry-forward). Approve as Paid, Unpaid, or Reject." />
      {error && <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-300">{error}</div>}
      <DataTable columns={columns} data={leaves} keyExtractor={(r) => r.id} emptyMessage="No leave requests." />
    </div>
  );
}

export function UniformFinePage() {
  const [fines, setFines] = useState<DbUniformFine[]>([]);
  const [employees, setEmployees] = useState<DbEmployee[]>([]);
  const [empId, setEmpId] = useState("");
  const [fineDate, setFineDate] = useState(new Date().toISOString().slice(0, 10));
  const [remarks, setRemarks] = useState("");
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [fRes, eRes] = await Promise.all([
      apiRequest<{ fines: DbUniformFine[] }>("/api/fines"),
      apiRequest<{ employees: DbEmployee[] }>("/api/admin/employees"),
    ]);
    setFines(fRes.fines);
    const active = eRes.employees.filter((e) => e.status === "Active");
    setEmployees(active);
    if (active[0] && !empId) setEmpId(active[0].id);
  }, [empId]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest("/api/admin/fines", {
        method: "POST",
        body: JSON.stringify({ employee_id: empId, fine_date: fineDate, remarks: remarks.trim() || null }),
      });
      setRemarks("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to record fine.");
    }
  };

  const columns: Column<DbUniformFine>[] = [
    { key: "emp", header: "Staff", render: (f) => <span className="font-semibold text-white">{f.employee?.full_name ?? "Staff"}</span> },
    { key: "date", header: "Date", render: (f) => <span className="font-mono text-xs text-white">{f.fine_date}</span> },
    { key: "amt", header: "Amount", render: (f) => <span className="font-bold text-rose-400">{formatINR(Number(f.amount))}</span> },
    { key: "status", header: "Status", render: (f) => <Badge variant={f.status === "Waived" ? "success" : "danger"}>{f.status}</Badge> },
    {
      key: "actions",
      header: "Action",
      align: "right",
      render: (f) =>
        f.status !== "Waived" ? (
          <Button size="sm" variant="secondary" onClick={() => void apiRequest(`/api/admin/fines/${f.id}`, { method: "PATCH", body: JSON.stringify({ status: "Waived" }) }).then(() => load())}>
            Waive
          </Button>
        ) : null,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Uniform & Fine (₹100)" description="Record fixed ₹100 uniform fines. Automatically deducted in monthly salary." />
      {error && <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-300">{error}</div>}
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><ShieldAlert className="h-4 w-4 text-rose-400" /> Issue ₹100 Fine</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={handleAdd} className="grid gap-3 sm:grid-cols-4">
            <select value={empId} onChange={(e) => setEmpId(e.target.value)} className="h-10 rounded-lg border border-border bg-surface-elevated px-3 text-sm text-white">
              {employees.map((e) => <option key={e.id} value={e.id}>{e.full_name}</option>)}
            </select>
            <input type="date" required value={fineDate} onChange={(e) => setFineDate(e.target.value)} className="h-10 rounded-lg border border-border bg-surface-elevated px-3 text-sm text-white" />
            <input placeholder="Remarks (e.g. No T-shirt)" value={remarks} onChange={(e) => setRemarks(e.target.value)} className="h-10 rounded-lg border border-border bg-surface-elevated px-3 text-sm text-white" />
            <Button type="submit">Issue ₹100 Fine</Button>
          </form>
        </CardContent>
      </Card>
      <DataTable columns={columns} data={fines} keyExtractor={(f) => f.id} emptyMessage="No fines recorded." />
    </div>
  );
}

export function OffSeasonTasksPage() {
  const [tasks, setTasks] = useState<Array<{ id: string; title: string; category: DbTaskCategory; assigned_employee_name: string | null; due_date: string; priority: DbTaskPriority; status: DbTaskStatus }>>([]);
  const [employees, setEmployees] = useState<DbEmployee[]>([]);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<DbTaskCategory>("Speaker Maintenance");
  const [empId, setEmpId] = useState("");
  const [dueDate] = useState(new Date().toISOString().slice(0, 10));

  const load = useCallback(async () => {
    const [tRes, eRes] = await Promise.all([
      apiRequest<{ tasks: typeof tasks }>("/api/tasks"),
      apiRequest<{ employees: DbEmployee[] }>("/api/admin/employees"),
    ]);
    setTasks(tRes.tasks);
    setEmployees(eRes.employees.filter((e) => e.status === "Active"));
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest("/api/tasks", {
      method: "POST",
      body: JSON.stringify({ title, category, assigned_employee_id: empId || null, due_date: dueDate, priority: "Medium" }),
    });
    setTitle("");
    await load();
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Team & Off-Season Tasks" description="Shared tasks visible to Admin and all staff." />
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><Wrench className="h-4 w-4 text-amber-400" /> Create Task</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={handleAdd} className="grid gap-3 sm:grid-cols-4">
            <input required placeholder="Task title" value={title} onChange={(e) => setTitle(e.target.value)} className="h-10 rounded-lg border border-border bg-surface-elevated px-3 text-sm text-white" />
            <select value={category} onChange={(e) => setCategory(e.target.value as DbTaskCategory)} className="h-10 rounded-lg border border-border bg-surface-elevated px-3 text-sm text-white">
              <option value="Speaker Maintenance">Speaker Maintenance</option>
              <option value="Cable & Truss Check">Cable &amp; Truss Check</option>
              <option value="Vehicle Service">Vehicle Service</option>
              <option value="Warehouse">Warehouse</option>
            </select>
            <select value={empId} onChange={(e) => setEmpId(e.target.value)} className="h-10 rounded-lg border border-border bg-surface-elevated px-3 text-sm text-white">
              <option value="">All / Unassigned</option>
              {employees.map((e) => <option key={e.id} value={e.id}>{e.full_name}</option>)}
            </select>
            <Button type="submit"><Plus className="h-4 w-4" /> Add Task</Button>
          </form>
        </CardContent>
      </Card>
      <div className="space-y-2.5">
        {tasks.map((t) => (
          <div key={t.id} className="flex items-center justify-between rounded-xl border border-border bg-surface/95 p-4">
            <div>
              <p className="font-semibold text-white">{t.title}</p>
              <p className="text-xs text-muted-foreground">{t.category} &bull; Assigned: {t.assigned_employee_name ?? "All"} &bull; Due {t.due_date}</p>
            </div>
            <Badge variant={t.status === "Completed" ? "success" : "warning"}>{t.status}</Badge>
          </div>
        ))}
      </div>
    </div>
  );
}

export function RulesRegulationsPage() {
  const [version, setVersion] = useState(1);
  const [rules, setRules] = useState<DbRulePolicy[]>([]);
  const [acceptances, setAcceptances] = useState<DbRuleAcceptance[]>([]);

  const load = useCallback(async () => {
    const res = await apiRequest<{ current_version: number; rules: DbRulePolicy[]; acceptances: DbRuleAcceptance[] }>("/api/rules");
    setVersion(res.current_version);
    setRules(res.rules);
    setAcceptances(res.acceptances);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handlePublish = async () => {
    await apiRequest("/api/admin/rules/publish", { method: "POST" });
    await load();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Rules & Regulations (v${version})`}
        description="Bilingual Hindi & English rules and employee digital signature tracking."
        actions={<Button size="sm" onClick={() => void handlePublish()}><ScrollText className="h-4 w-4" /> Publish New Version</Button>}
      />
      <div className="grid gap-3">
        {rules.filter((r) => r.version === version).map((r, i) => (
          <Card key={r.id}>
            <CardContent className="p-4 space-y-1 text-xs">
              <p className="text-sm font-bold text-white">{i + 1}. {r.title_en} / {r.title_hi}</p>
              <p className="text-muted-foreground">{r.content_en}</p>
              <p className="text-amber-300">{r.content_hi}</p>
            </CardContent>
          </Card>
        ))}
      </div>
      <Card>
        <CardHeader><CardTitle>Digital Signature Acceptances ({acceptances.length})</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {acceptances.map((a) => (
            <div key={a.id} className="flex items-center justify-between rounded-xl border border-border bg-surface-elevated p-3 text-xs">
              <div>
                <p className="font-semibold text-white">{a.employee?.full_name ?? "Employee"}</p>
                <p className="text-muted-foreground">v{a.rule_version} &bull; {new Date(a.accepted_at).toLocaleString("en-IN")}</p>
              </div>
              <img src={a.digital_signature} alt="Signature" className="h-10 rounded bg-white p-1" />
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

export function NotificationsPage() {
  const [list, setList] = useState<DbNotification[]>([]);
  const load = useCallback(async () => {
    const res = await apiRequest<{ notifications: DbNotification[] }>("/api/notifications");
    setList(res.notifications);
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications"
        description="System alerts and activity notifications."
        actions={
          <Button size="sm" variant="secondary" onClick={() => void apiRequest("/api/notifications/read-all", { method: "POST" }).then(() => load())}>
            <Bell className="h-4 w-4" /> Mark All Read
          </Button>
        }
      />
      <div className="space-y-2.5">
        {list.length === 0 ? (
          <p className="text-sm text-muted-foreground">No notifications yet.</p>
        ) : (
          list.map((n) => (
            <div key={n.id} className={`flex items-center justify-between rounded-xl border p-4 ${n.is_read ? "border-border bg-surface/60" : "border-amber-400 bg-surface-elevated"}`}>
              <div>
                <p className="text-sm font-semibold text-white">{n.title}</p>
                <p className="text-xs text-muted-foreground">{n.message}</p>
              </div>
              {!n.is_read && (
                <Button size="sm" variant="ghost" onClick={() => void apiRequest(`/api/notifications/${n.id}/read`, { method: "PATCH" }).then(() => load())}>
                  Mark Read
                </Button>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function SettingsPage() {
  const [businessName, setBusinessName] = useState("Chandan DJ & Sounds");
  const [businessPhone, setBusinessPhone] = useState("+91 88940 57705");
  const [isPeak, setIsPeak] = useState(true);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    apiRequest<{ settings: { business_name: string; business_phone: string | null; is_peak_season: boolean } }>("/api/settings").then((res) => {
      if (res.settings) {
        setBusinessName(res.settings.business_name);
        setBusinessPhone(res.settings.business_phone ?? "");
        setIsPeak(res.settings.is_peak_season);
      }
    });
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest("/api/admin/settings", {
      method: "PATCH",
      body: JSON.stringify({ business_name: businessName, business_phone: businessPhone, is_peak_season: isPeak }),
    });
    setSaved(true);
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Settings" description="Confirmed Chandan DJ & Sounds business rules and season toggle." />
      {saved && <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-300">Settings saved.</div>}
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><Settings className="h-4 w-4 text-amber-400" /> Business &amp; Policy Settings</CardTitle><CardDescription>Confirmed rules: ₹40/day bike petrol, ₹100 uniform fine, 3 paid leaves/month, 1st–5th salary window.</CardDescription></CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="space-y-4">
            <input value={businessName} onChange={(e) => setBusinessName(e.target.value)} className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-white" />
            <input value={businessPhone} onChange={(e) => setBusinessPhone(e.target.value)} className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-white" />
            <label className="flex items-center gap-2 text-sm text-white">
              <input type="checkbox" checked={isPeak} onChange={(e) => setIsPeak(e.target.checked)} className="h-4 w-4 accent-amber-400" />
              Peak Season Active
            </label>
            <Button type="submit">Save Settings</Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

export function ReportsPage() {
  const [category, setCategory] = useState("salary");
  const [rows, setRows] = useState<Array<Array<string | number>>>([]);
  const [headers, setHeaders] = useState<string[]>([]);

  const loadReport = useCallback(async () => {
    if (category === "salary") {
      const res = await apiRequest<{ salaries: Array<{ employee?: { full_name: string } | null; salary_month: string; working_days: number; final_salary: number; paid_amount: number; pending_amount: number; status: string }> }>("/api/salaries");
      setHeaders(["Employee", "Month", "Days", "Final", "Paid", "Pending", "Status"]);
      setRows(res.salaries.map((s) => [s.employee?.full_name ?? "Staff", s.salary_month, s.working_days, s.final_salary, s.paid_amount, s.pending_amount, s.status]));
    } else if (category === "attendance") {
      const res = await apiRequest<{ records: Array<{ employee?: { full_name: string } | null; attendance_date: string; duty_slot: string; status: string; daily_earning: number }> }>("/api/attendance");
      setHeaders(["Employee", "Date", "Duty", "Status", "Daily Earning"]);
      setRows(res.records.map((r) => [r.employee?.full_name ?? "Staff", r.attendance_date, r.duty_slot, r.status, r.daily_earning]));
    } else {
      const res = await apiRequest<{ bookings: Array<{ event_title: string; client_name: string; event_date: string; venue: string; amount: number; status: string }> }>("/api/admin/bookings");
      setHeaders(["Event", "Client", "Date", "Venue", "Amount", "Status"]);
      setRows(res.bookings.map((b) => [b.event_title, b.client_name, b.event_date, b.venue, b.amount, b.status]));
    }
  }, [category]);

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  const exportPdf = () => {
    const doc = new jsPDF();
    doc.text(`Chandan DJ & Sounds — ${category.toUpperCase()} Report`, 14, 15);
    autoTable(doc, { startY: 22, head: [headers], body: rows });
    doc.save(`chandan-dj-${category}-report.pdf`);
  };

  const exportExcel = () => {
    const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Report");
    XLSX.writeFile(wb, `chandan-dj-${category}-report.xlsx`);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports & Exports"
        description="Download formatted PDF and Excel reports."
        actions={
          <div className="flex flex-wrap gap-2">
            <select value={category} onChange={(e) => setCategory(e.target.value)} className="h-9 rounded-lg border border-border bg-surface-elevated px-3 text-xs text-white">
              <option value="salary">Salary &amp; Payment Report</option>
              <option value="attendance">Attendance Report</option>
              <option value="bookings">Booking Report</option>
            </select>
            <Button size="sm" variant="secondary" onClick={() => void loadReport()}><RefreshCw className="h-3.5 w-3.5" /> Refresh</Button>
            <Button size="sm" variant="secondary" onClick={exportPdf}><Download className="h-3.5 w-3.5" /> PDF</Button>
            <Button size="sm" onClick={exportExcel}><FileSpreadsheet className="h-3.5 w-3.5" /> Excel</Button>
          </div>
        }
      />
      <div className="overflow-x-auto rounded-xl border border-border bg-surface/95">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-border bg-surface-elevated">
              {headers.map((h) => <th key={h} className="px-4 py-3 text-amber-300">{h}</th>)}
            </tr>
          </thead>
          <tbody className="divide-y divide-border/40">
            {rows.map((r, i) => (
              <tr key={i}>
                {r.map((cell, j) => <td key={j} className="px-4 py-2.5 text-foreground">{String(cell)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
