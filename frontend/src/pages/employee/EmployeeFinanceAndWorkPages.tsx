import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Download, ExternalLink, FileSpreadsheet, Plus, Save } from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { formatINR } from "@/lib/format";
import { SignaturePad } from "@/components/rules/SignaturePad";
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, DataTable, PageHeader, type Column } from "@/components/ui";
import type { EmployeeSafeAssignedBooking } from "@/types/booking";
import type { DbAdvancePayment, DbEmployeeExpense, DbSalaryPayment } from "@/types/finance";
import type { DbLeaveRequest, DbLeaveType, DbNotification, DbPetrolAllowance, DbRulePolicy, DbTaskCategory, DbTaskStatus, DbUniformFine } from "@/types/operations";

export function EmployeeBookingsPage() {
  const [bookings, setBookings] = useState<EmployeeSafeAssignedBooking[]>([]);
  useEffect(() => {
    apiRequest<{ bookings: EmployeeSafeAssignedBooking[] }>("/api/employee/bookings").then((r) => setBookings(r.bookings));
  }, []);

  const columns: Column<EmployeeSafeAssignedBooking>[] = [
    { key: "date", header: "Event Date", render: (b) => <span className="font-semibold text-white">{b.event_date}</span> },
    { key: "venue", header: "Venue / Address", render: (b) => <span className="text-foreground">{b.venue}</span> },
    { key: "time", header: "Timings", render: (b) => <span className="text-muted-foreground">{b.start_time.slice(0, 5)} – {b.end_time.slice(0, 5)}</span> },
    { key: "carry", header: "Items to Carry", render: (b) => <span className="text-xs text-amber-300">{b.items_to_carry ?? "—"}</span> },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="My Bookings" description="Assigned event dates, venues, timings, and items to carry." />
      <DataTable columns={columns} data={bookings} keyExtractor={(b) => b.assignment_id} emptyMessage="No bookings assigned yet." />
    </div>
  );
}

export function EmployeeSalaryPage() {
  const [salaries, setSalaries] = useState<DbSalaryPayment[]>([]);
  useEffect(() => {
    apiRequest<{ salaries: DbSalaryPayment[] }>("/api/salaries").then((r) => setSalaries(r.salaries));
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader title="My Salary & Payments" description="Read-only salary breakdown, deductions, and Cash/UPI payment history." />
      {salaries.length === 0 ? (
        <Card><CardContent className="py-10 text-center text-sm text-muted-foreground">No salary records yet.</CardContent></Card>
      ) : (
        salaries.map((sal) => (
          <Card key={sal.id}>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Month: {sal.salary_month.slice(0, 7)}</CardTitle>
                <CardDescription>{sal.employee_type_snapshot} &bull; {sal.working_days} working days</CardDescription>
              </div>
              <Badge variant={sal.status === "Paid" ? "success" : sal.status === "Partial" ? "warning" : "danger"}>{sal.status}</Badge>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7 text-xs">
              <div className="rounded-lg bg-surface-elevated p-3"><p className="text-muted-foreground">Daily Earnings</p><p className="font-bold text-white">{formatINR(sal.daily_earnings_total ?? 0)}</p></div>
              <div className="rounded-lg bg-surface-elevated p-3"><p className="text-muted-foreground">Petrol</p><p className="font-bold text-emerald-400">+{formatINR(sal.petrol_allowance)}</p></div>
              <div className="rounded-lg bg-surface-elevated p-3"><p className="text-muted-foreground">Expenses</p><p className="font-bold text-emerald-400">+{formatINR(sal.approved_expenses_total ?? 0)}</p></div>
              <div className="rounded-lg bg-surface-elevated p-3"><p className="text-muted-foreground">Advance</p><p className="font-bold text-rose-400">-{formatINR(sal.advance_deduction)}</p></div>
              <div className="rounded-lg bg-surface-elevated p-3"><p className="text-muted-foreground">Fine</p><p className="font-bold text-rose-400">-{formatINR(sal.fine_deduction)}</p></div>
              <div className="rounded-lg bg-surface-elevated p-3"><p className="text-muted-foreground">Final Salary</p><p className="font-bold text-white">{formatINR(sal.final_salary)}</p></div>
              <div className="rounded-lg bg-surface-elevated p-3"><p className="text-muted-foreground">Pending</p><p className="font-bold text-amber-300">{formatINR(sal.pending_amount)}</p></div>
            </CardContent>
          </Card>
        ))
      )}
    </div>
  );
}

export function EmployeeAdvancesPage() {
  const [advances, setAdvances] = useState<DbAdvancePayment[]>([]);
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");

  const load = useCallback(async () => {
    const res = await apiRequest<{ advances: DbAdvancePayment[] }>("/api/advances");
    setAdvances(res.advances);
  }, []);
  useEffect(() => { void load(); }, [load]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest("/api/employee/advances", {
      method: "POST",
      body: JSON.stringify({ requested_amount: Number(amount), reason }),
    });
    setAmount("");
    setReason("");
    await load();
  };

  return (
    <div className="space-y-6">
      <PageHeader title="My Advances" description="Submit an advance request and view outstanding balance." />
      <Card>
        <CardHeader><CardTitle>Request Advance</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={submit} className="grid gap-3 sm:grid-cols-3">
            <input type="number" required min="1" placeholder="Amount (₹)" value={amount} onChange={(e) => setAmount(e.target.value)} className="h-10 rounded-lg border border-border bg-surface-elevated px-3 text-sm text-white" />
            <input required placeholder="Reason" value={reason} onChange={(e) => setReason(e.target.value)} className="h-10 rounded-lg border border-border bg-surface-elevated px-3 text-sm text-white" />
            <Button type="submit">Submit Request</Button>
          </form>
        </CardContent>
      </Card>
      <div className="space-y-2">
        {advances.map((a) => (
          <div key={a.id} className="flex items-center justify-between rounded-xl border border-border bg-surface/95 p-4 text-xs">
            <div><p className="font-semibold text-white">{formatINR(Number(a.approved_amount ?? a.requested_amount))} — {a.reason}</p><p className="text-muted-foreground">{a.advance_date} &bull; Recovered: {formatINR(Number(a.recovered_amount))}</p></div>
            <Badge variant={a.status === "Approved" || a.status === "Settled" ? "success" : a.status === "Rejected" ? "danger" : "warning"}>{a.status}</Badge>
          </div>
        ))}
      </div>
    </div>
  );
}

export function EmployeeExpensesPage() {
  const [expenses, setExpenses] = useState<DbEmployeeExpense[]>([]);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [receipt, setReceipt] = useState<File | null>(null);

  const load = useCallback(async () => {
    const res = await apiRequest<{ expenses: DbEmployeeExpense[] }>("/api/expenses");
    setExpenses(res.expenses);
  }, []);
  useEffect(() => { void load(); }, [load]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const form = new FormData();
    form.append("expense_date", date);
    form.append("amount", amount);
    form.append("description", description);
    if (receipt) form.append("receipt", receipt);
    await apiRequest("/api/employee/expenses", { method: "POST", body: form });
    setAmount("");
    setDescription("");
    setReceipt(null);
    await load();
  };

  return (
    <div className="space-y-6">
      <PageHeader title="My Expenses" description="Submit expenses with optional receipt. Approved expenses add to salary." />
      <Card>
        <CardHeader><CardTitle>Submit Expense</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
            <input type="date" required value={date} onChange={(e) => setDate(e.target.value)} className="h-10 rounded-lg border border-border bg-surface-elevated px-3 text-sm text-white" />
            <input type="number" required min="1" placeholder="Amount (₹)" value={amount} onChange={(e) => setAmount(e.target.value)} className="h-10 rounded-lg border border-border bg-surface-elevated px-3 text-sm text-white" />
            <input required placeholder="Description" value={description} onChange={(e) => setDescription(e.target.value)} className="h-10 rounded-lg border border-border bg-surface-elevated px-3 text-sm text-white sm:col-span-2" />
            <input type="file" accept="image/*,.pdf" onChange={(e) => setReceipt(e.target.files?.[0] ?? null)} className="text-xs text-muted-foreground" />
            <Button type="submit">Submit Expense</Button>
          </form>
        </CardContent>
      </Card>
      <div className="space-y-2">
        {expenses.map((ex) => (
          <div key={ex.id} className="flex items-center justify-between rounded-xl border border-border bg-surface/95 p-4 text-xs">
            <div>
              <p className="font-semibold text-white">{formatINR(Number(ex.amount))} — {ex.description}</p>
              <p className="text-muted-foreground">{ex.expense_date}</p>
              {ex.receipt_url && <a href={ex.receipt_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-amber-300">Receipt <ExternalLink className="h-3 w-3" /></a>}
            </div>
            <Badge variant={ex.status === "Approved" ? "success" : ex.status === "Rejected" ? "danger" : "warning"}>{ex.status}</Badge>
          </div>
        ))}
      </div>
    </div>
  );
}

export function EmployeeLeavesPage() {
  const [leaves, setLeaves] = useState<DbLeaveRequest[]>([]);
  const [leaveType, setLeaveType] = useState<DbLeaveType>("Paid");
  const [fromDate, setFromDate] = useState(new Date().toISOString().slice(0, 10));
  const [toDate, setToDate] = useState(new Date().toISOString().slice(0, 10));
  const [reason, setReason] = useState("");

  const load = useCallback(async () => {
    const res = await apiRequest<{ leaves: DbLeaveRequest[] }>("/api/leaves");
    setLeaves(res.leaves);
  }, []);
  useEffect(() => { void load(); }, [load]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest("/api/employee/leaves", {
      method: "POST",
      body: JSON.stringify({ leave_type: leaveType, from_date: fromDate, to_date: toDate, reason }),
    });
    setReason("");
    await load();
  };

  return (
    <div className="space-y-6">
      <PageHeader title="My Leaves" description="Max 3 paid leaves/month (no carry-forward). Inform the owner by phone for emergency leave." />
      <Card>
        <CardHeader><CardTitle>Apply for Leave</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={submit} className="grid gap-3 sm:grid-cols-3">
            <select value={leaveType} onChange={(e) => setLeaveType(e.target.value as DbLeaveType)} className="h-10 rounded-lg border border-border bg-surface-elevated px-3 text-sm text-white">
              <option value="Paid">Paid</option>
              <option value="Casual">Casual</option>
              <option value="Sick">Sick</option>
              <option value="Emergency">Emergency</option>
            </select>
            <input type="date" required value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="h-10 rounded-lg border border-border bg-surface-elevated px-3 text-sm text-white" />
            <input type="date" required value={toDate} onChange={(e) => setToDate(e.target.value)} className="h-10 rounded-lg border border-border bg-surface-elevated px-3 text-sm text-white" />
            <input required placeholder="Leave reason" value={reason} onChange={(e) => setReason(e.target.value)} className="h-10 rounded-lg border border-border bg-surface-elevated px-3 text-sm text-white sm:col-span-2" />
            <Button type="submit">Submit Leave Request</Button>
          </form>
        </CardContent>
      </Card>
      <div className="space-y-2">
        {leaves.map((l) => (
          <div key={l.id} className="flex items-center justify-between rounded-xl border border-border bg-surface/95 p-4 text-xs">
            <div><p className="font-semibold text-white">{l.leave_type} ({l.from_date} → {l.to_date})</p><p className="text-muted-foreground">{l.reason}</p></div>
            <Badge variant={l.status === "Approved" ? "success" : l.status === "Rejected" ? "danger" : "warning"}>{l.status}</Badge>
          </div>
        ))}
      </div>
    </div>
  );
}

export function EmployeePetrolPage() {
  const [records, setRecords] = useState<DbPetrolAllowance[]>([]);
  useEffect(() => {
    apiRequest<{ records: DbPetrolAllowance[] }>("/api/petrol").then((r) => setRecords(r.records));
  }, []);
  return (
    <div className="space-y-6">
      <PageHeader title="My Petrol Allowance" description="Fixed ₹40 per qualifying working day when you bring your own bike." />
      <div className="space-y-2">
        {records.map((r) => (
          <div key={r.id} className="flex items-center justify-between rounded-xl border border-border bg-surface/95 p-4 text-xs">
            <span className="font-mono text-white">{r.allowance_date}</span>
            <Badge variant={r.brought_bike ? "success" : "default"}>{r.brought_bike ? "Bike Brought" : "No Bike"}</Badge>
            <span className="font-bold text-emerald-400">{formatINR(Number(r.amount))}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function EmployeeFinesPage() {
  const [fines, setFines] = useState<DbUniformFine[]>([]);
  useEffect(() => {
    apiRequest<{ fines: DbUniformFine[] }>("/api/fines").then((r) => setFines(r.fines));
  }, []);
  return (
    <div className="space-y-6">
      <PageHeader title="My Uniform Fines" description="Read-only uniform fine history (₹100 per violation)." />
      <div className="space-y-2">
        {fines.map((f) => (
          <div key={f.id} className="flex items-center justify-between rounded-xl border border-border bg-surface/95 p-4 text-xs">
            <div><p className="font-mono text-white">{f.fine_date}</p><p className="text-muted-foreground">{f.reason || "Uniform violation"}</p></div>
            <span className="font-bold text-rose-400">{formatINR(Number(f.amount))}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function EmployeeTasksPage() {
  const { employee, user } = useAuth();
  const [tasks, setTasks] = useState<Array<{ id: string; title: string; category: DbTaskCategory; assigned_employee_id: string | null; assigned_employee_name: string | null; due_date: string; status: DbTaskStatus; created_by: string }>>([]);
  const [staff, setStaff] = useState<Array<{ id: string; full_name: string }>>([]);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<DbTaskCategory>("Speaker Maintenance");
  const [assignTo, setAssignTo] = useState("");

  const load = useCallback(async () => {
    const [tRes, sRes] = await Promise.all([
      apiRequest<{ tasks: typeof tasks }>("/api/tasks"),
      apiRequest<{ staff: typeof staff }>("/api/staff-directory"),
    ]);
    setTasks(tRes.tasks);
    setStaff(sRes.staff);
  }, []);
  useEffect(() => { void load(); }, [load]);

  const addTask = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest("/api/tasks", {
      method: "POST",
      body: JSON.stringify({ title, category, assigned_employee_id: assignTo || null, due_date: new Date().toISOString().slice(0, 10), priority: "Medium" }),
    });
    setTitle("");
    await load();
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Team Tasks" description="Everyone can view all tasks and add tasks." />
      <Card>
        <CardHeader><CardTitle>Add Task</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={addTask} className="grid gap-3 sm:grid-cols-4">
            <input required placeholder="Task title" value={title} onChange={(e) => setTitle(e.target.value)} className="h-10 rounded-lg border border-border bg-surface-elevated px-3 text-sm text-white" />
            <select value={category} onChange={(e) => setCategory(e.target.value as DbTaskCategory)} className="h-10 rounded-lg border border-border bg-surface-elevated px-3 text-sm text-white">
              <option value="Speaker Maintenance">Speaker Maintenance</option>
              <option value="Cable & Truss Check">Cable &amp; Truss Check</option>
              <option value="Vehicle Service">Vehicle Service</option>
              <option value="Warehouse">Warehouse</option>
            </select>
            <select value={assignTo} onChange={(e) => setAssignTo(e.target.value)} className="h-10 rounded-lg border border-border bg-surface-elevated px-3 text-sm text-white">
              <option value="">All / Unassigned</option>
              {staff.map((s) => <option key={s.id} value={s.id}>{s.full_name}</option>)}
            </select>
            <Button type="submit"><Plus className="h-4 w-4" /> Add Task</Button>
          </form>
        </CardContent>
      </Card>
      <div className="space-y-2.5">
        {tasks.map((t) => {
          const canUpdate = t.assigned_employee_id === employee?.id || t.created_by === user?.id;
          return (
            <div key={t.id} className="flex items-center justify-between rounded-xl border border-border bg-surface/95 p-4 text-xs">
              <div>
                <p className="text-sm font-semibold text-white">{t.title}</p>
                <p className="text-muted-foreground">Assigned to: {t.assigned_employee_name ?? "All"} &bull; Due {t.due_date}</p>
              </div>
              {canUpdate ? (
                <select
                  value={t.status}
                  onChange={(e) => void apiRequest(`/api/tasks/${t.id}/status`, { method: "PATCH", body: JSON.stringify({ status: e.target.value }) }).then(() => load())}
                  className="h-8 rounded-lg border border-border bg-surface-elevated px-2 text-xs text-white"
                >
                  <option value="Pending">Pending</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Completed">Completed</option>
                </select>
              ) : (
                <Badge>{t.status}</Badge>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function EmployeeNotificationsPage() {
  const [list, setList] = useState<DbNotification[]>([]);
  const load = useCallback(async () => {
    const r = await apiRequest<{ notifications: DbNotification[] }>("/api/notifications");
    setList(r.notifications);
  }, []);
  useEffect(() => { void load(); }, [load]);
  return (
    <div className="space-y-6">
      <PageHeader title="Notifications" description="Your personal alerts and decisions." actions={<Button size="sm" variant="secondary" onClick={() => void apiRequest("/api/notifications/read-all", { method: "POST" }).then(() => load())}>Mark All Read</Button>} />
      <div className="space-y-2">
        {list.map((n) => (
          <div key={n.id} className="flex items-center justify-between rounded-xl border border-border bg-surface/95 p-4 text-xs">
            <div><p className="font-semibold text-white">{n.title}</p><p className="text-muted-foreground">{n.message}</p></div>
            {!n.is_read && <Button size="sm" variant="ghost" onClick={() => void apiRequest(`/api/notifications/${n.id}/read`, { method: "PATCH" }).then(() => load())}>Read</Button>}
          </div>
        ))}
      </div>
    </div>
  );
}

export function EmployeeRulesPage() {
  const { currentRulesVersion, hasAcceptedLatestRules, refreshAuth } = useAuth();
  const [rules, setRules] = useState<DbRulePolicy[]>([]);
  const [sig, setSig] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    apiRequest<{ rules: DbRulePolicy[] }>("/api/rules").then((r) => setRules(r.rules.filter((x) => x.version === currentRulesVersion)));
  }, [currentRulesVersion]);

  const accept = async () => {
    if (!sig) return;
    await apiRequest("/api/employee/rules/accept", {
      method: "POST",
      body: JSON.stringify({ rule_version: currentRulesVersion, digital_signature: sig }),
    });
    setSaved(true);
    await refreshAuth();
  };

  return (
    <div className="space-y-6">
      <PageHeader title={`Rules & Agreement (v${currentRulesVersion})`} description="Read all bilingual rules and sign below." />
      {saved && <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-300">Agreement accepted!</div>}
      <div className="space-y-2.5">
        {rules.map((r, i) => (
          <Card key={r.id}><CardContent className="p-4 text-xs space-y-1"><p className="font-bold text-white">{i + 1}. {r.title_en} / {r.title_hi}</p><p className="text-muted-foreground">{r.content_en}</p><p className="text-amber-300">{r.content_hi}</p></CardContent></Card>
        ))}
      </div>
      {!hasAcceptedLatestRules && (
        <Card>
          <CardHeader><CardTitle>Digital Signature Required</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <SignaturePad onSignatureChange={setSig} />
            <Button onClick={() => void accept()} disabled={!sig}><CheckCircle2 className="h-4 w-4" /> Accept &amp; Sign</Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export function EmployeeProfilePage() {
  const { employee, refreshAuth } = useAuth();
  const [phone, setPhone] = useState(employee?.phone ?? "");
  const [address, setAddress] = useState(employee?.address ?? "");
  const [photo, setPhoto] = useState<File | null>(null);
  const [saved, setSaved] = useState(false);

  if (!employee) return null;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const form = new FormData();
    form.append("phone", phone);
    form.append("address", address);
    if (photo) form.append("photo", photo);
    await apiRequest("/api/employee/profile", { method: "POST", body: form });
    setSaved(true);
    await refreshAuth();
  };

  return (
    <div className="space-y-6">
      <PageHeader title="My Profile" description="View employment info and update your photo, mobile number, or address." />
      {saved && <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-300">Profile updated!</div>}
      <Card>
        <CardContent className="p-6 space-y-4">
          <div className="flex items-center gap-4">
            {employee.photo_url ? (
              <img src={employee.photo_url} alt={employee.full_name} className="h-16 w-16 rounded-2xl object-cover" />
            ) : (
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-500/20 text-lg font-bold text-amber-300">{employee.full_name.slice(0, 2).toUpperCase()}</div>
            )}
            <div>
              <h2 className="text-lg font-bold text-white">{employee.full_name}</h2>
              <p className="text-xs text-muted-foreground">{employee.employee_type} &bull; Joined {employee.joining_date}</p>
            </div>
          </div>
          <form onSubmit={save} className="grid gap-4 sm:grid-cols-2 pt-4 border-t border-border">
            <input required value={phone} onChange={(e) => setPhone(e.target.value)} className="h-10 rounded-lg border border-border bg-surface-elevated px-3 text-sm text-white" />
            <input type="file" accept="image/*" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} className="text-xs text-muted-foreground" />
            <input required value={address} onChange={(e) => setAddress(e.target.value)} className="h-10 rounded-lg border border-border bg-surface-elevated px-3 text-sm text-white sm:col-span-2" />
            <div className="sm:col-span-2 flex justify-end"><Button type="submit" size="sm"><Save className="h-4 w-4" /> Save Details</Button></div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

export function EmployeeReportsPage() {
  const [salaries, setSalaries] = useState<DbSalaryPayment[]>([]);
  useEffect(() => {
    apiRequest<{ salaries: DbSalaryPayment[] }>("/api/salaries").then((r) => setSalaries(r.salaries));
  }, []);

  const exportPdf = () => {
    const doc = new jsPDF();
    doc.text("Chandan DJ & Sounds — My Salary Report", 14, 15);
    autoTable(doc, {
      startY: 22,
      head: [["Month", "Days", "Final", "Paid", "Pending", "Status"]],
      body: salaries.map((s) => [s.salary_month, s.working_days, s.final_salary, s.paid_amount, s.pending_amount, s.status]),
    });
    doc.save("my-salary-report.pdf");
  };

  const exportExcel = () => {
    const ws = XLSX.utils.json_to_sheet(salaries);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Salary");
    XLSX.writeFile(wb, "my-salary-report.xlsx");
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Reports"
        description="Export your personal salary & work reports."
        actions={
          <div className="flex gap-2">
            <Button size="sm" variant="secondary" onClick={exportPdf}><Download className="h-3.5 w-3.5" /> PDF</Button>
            <Button size="sm" onClick={exportExcel}><FileSpreadsheet className="h-3.5 w-3.5" /> Excel</Button>
          </div>
        }
      />
      <Card><CardContent className="p-6 text-sm text-muted-foreground">Total personal salary records available for export: {salaries.length}</CardContent></Card>
    </div>
  );
}
