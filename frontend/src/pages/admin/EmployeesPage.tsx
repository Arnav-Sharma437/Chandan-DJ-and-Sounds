import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  Pencil,
  Plus,
  RefreshCw,
  Users,
  X,
} from "lucide-react";
import { apiRequest } from "@/lib/api";
import { formatINR } from "@/lib/format";
import {
  Badge,
  Button,
  DataTable,
  PageHeader,
  SearchFilterBar,
  StatCard,
  type Column,
} from "@/components/ui";
import type { DbEmployee, DbEmploymentStatus, DbEmployeeType } from "@/types/employee";

export function EmployeesPage() {
  const [employees, setEmployees] = useState<DbEmployee[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<DbEmployee | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [empType, setEmpType] = useState<DbEmployeeType>("Salary");
  const [monthlySalary, setMonthlySalary] = useState("");
  const [dailyWage, setDailyWage] = useState("500");
  const [nonOpWage, setNonOpWage] = useState("300");
  const [joiningDate, setJoiningDate] = useState(new Date().toISOString().slice(0, 10));
  const [status, setStatus] = useState<DbEmploymentStatus>("Active");
  const [loginPin, setLoginPin] = useState("");
  const [photoFile, setPhotoFile] = useState<File | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ employees: DbEmployee[] }>("/api/admin/employees");
      setEmployees(res.employees);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load employees.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setFullName("");
    setPhone("");
    setAddress("");
    setEmpType("Salary");
    setMonthlySalary("");
    setDailyWage("500");
    setNonOpWage("300");
    setJoiningDate(new Date().toISOString().slice(0, 10));
    setStatus("Active");
    setLoginPin("");
    setPhotoFile(null);
    setModalOpen(true);
  };

  const openEdit = (emp: DbEmployee) => {
    setEditing(emp);
    setFullName(emp.full_name);
    setPhone(emp.phone);
    setAddress(emp.address);
    setEmpType(emp.employee_type);
    setMonthlySalary(emp.monthly_salary ? String(emp.monthly_salary) : "");
    setDailyWage(emp.daily_wage ? String(emp.daily_wage) : "");
    setNonOpWage(emp.non_operational_daily_wage ? String(emp.non_operational_daily_wage) : "");
    setJoiningDate(emp.joining_date);
    setStatus(emp.status);
    setLoginPin("");
    setPhotoFile(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setSuccess(null);

    try {
      const form = new FormData();
      form.append("full_name", fullName.trim());
      form.append("phone", phone.trim());
      form.append("address", address.trim());
      form.append("employee_type", empType);
      if (empType === "Salary") {
        form.append("monthly_salary", monthlySalary || "0");
      } else {
        form.append("daily_wage", dailyWage || "0");
        form.append("non_operational_daily_wage", nonOpWage || dailyWage || "0");
      }
      form.append("joining_date", joiningDate);
      form.append("status", status);
      if (loginPin.trim()) form.append("login_pin", loginPin.trim());
      if (photoFile) form.append("photo", photoFile);

      if (editing) {
        await apiRequest(`/api/admin/employees/${editing.id}`, {
          method: "POST",
          body: form,
        });
        setSuccess(`Updated ${fullName}.`);
      } else {
        await apiRequest("/api/admin/employees", {
          method: "POST",
          body: form,
        });
        setSuccess(`Created employee ${fullName}.`);
      }

      setModalOpen(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save employee.");
    } finally {
      setSubmitting(false);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return employees.filter((e) => {
      const matchStatus = statusFilter === "ALL" || e.status === statusFilter;
      const matchQ =
        !q ||
        e.full_name.toLowerCase().includes(q) ||
        e.phone.toLowerCase().includes(q);
      return matchStatus && matchQ;
    });
  }, [employees, search, statusFilter]);

  const columns: Column<DbEmployee>[] = [
    {
      key: "name",
      header: "Staff Member",
      render: (emp) => (
        <div className="flex items-center gap-3">
          {emp.photo_url ? (
            <img src={emp.photo_url} alt={emp.full_name} className="h-9 w-9 rounded-full object-cover" />
          ) : (
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-amber-500/20 text-xs font-bold text-amber-300">
              {emp.full_name.slice(0, 2).toUpperCase()}
            </div>
          )}
          <div>
            <p className="font-semibold text-white">{emp.full_name}</p>
            <p className="text-xs text-muted-foreground">{emp.phone}</p>
          </div>
        </div>
      ),
    },
    {
      key: "type",
      header: "Pay Type",
      render: (emp) => (
        <div>
          <Badge variant="purple">{emp.employee_type}</Badge>
          <p className="mt-1 text-xs text-muted-foreground">
            {emp.employee_type === "Salary"
              ? `${formatINR(Number(emp.monthly_salary ?? 0))}/mo`
              : `Op ${formatINR(Number(emp.daily_wage ?? 0))} · Non-Op ${formatINR(Number(emp.non_operational_daily_wage ?? emp.daily_wage ?? 0))}`}
          </p>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      align: "center",
      render: (emp) => (
        <Badge variant={emp.status === "Active" ? "success" : "danger"}>
          {emp.status}
        </Badge>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (emp) => (
        <div className="inline-flex items-center gap-1.5">
          <Link to={`/employees/${emp.id}`}>
            <Button variant="ghost" size="sm">
              <Eye className="h-3.5 w-3.5" /> Profile
            </Button>
          </Link>
          <Button variant="secondary" size="sm" onClick={() => openEdit(emp)}>
            <Pencil className="h-3.5 w-3.5" /> Edit
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Employees"
        description="Manage crew members, pay types, login PINs, and active status."
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={() => void load()} disabled={loading}>
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </Button>
            <Button size="sm" onClick={openCreate}>
              <Plus className="h-4 w-4" />
              Add Employee
            </Button>
          </>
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

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Total Employees" value={employees.length} icon={Users} tone="purple" />
        <StatCard label="Active Staff" value={employees.filter((e) => e.status === "Active").length} icon={Users} tone="emerald" />
        <StatCard label="Inactive" value={employees.filter((e) => e.status === "Inactive").length} icon={Users} tone="rose" />
      </div>

      <SearchFilterBar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search by name or mobile..."
        filterValue={statusFilter}
        onFilterChange={setStatusFilter}
        filterOptions={[
          { label: "All", value: "ALL" },
          { label: "Active", value: "Active" },
          { label: "Inactive", value: "Inactive" },
        ]}
      />

      <DataTable
        columns={columns}
        data={filtered}
        keyExtractor={(e) => e.id}
        emptyMessage="No employees registered yet."
      />

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-amber-500/40 bg-surface p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h2 className="text-lg font-bold text-white">
                {editing ? "Edit Employee" : "Add Employee"}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)} className="text-muted-foreground">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <label className="text-xs text-muted-foreground">Full Name *</label>
                <input required value={fullName} onChange={(e) => setFullName(e.target.value)} className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-white" />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs text-muted-foreground">Mobile Number *</label>
                <input required value={phone} onChange={(e) => setPhone(e.target.value)} className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-white" />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs text-muted-foreground">
                  {editing ? "New Login PIN (optional)" : "Login PIN *"}
                </label>
                <input required={!editing} value={loginPin} onChange={(e) => setLoginPin(e.target.value)} placeholder="e.g. 123456" className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-white" />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <label className="text-xs text-muted-foreground">Address *</label>
                <input required value={address} onChange={(e) => setAddress(e.target.value)} className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-white" />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs text-muted-foreground">Employee Type *</label>
                <select value={empType} onChange={(e) => setEmpType(e.target.value as DbEmployeeType)} className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-white">
                  <option value="Salary">Salary</option>
                  <option value="Daily Wages">Daily Wages</option>
                </select>
              </div>
              {empType === "Salary" ? (
                <div className="space-y-1.5">
                  <label className="text-xs text-muted-foreground">Monthly Salary (₹) *</label>
                  <input type="number" required value={monthlySalary} onChange={(e) => setMonthlySalary(e.target.value)} className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-white" />
                </div>
              ) : (
                <>
                  <div className="space-y-1.5">
                    <label className="text-xs text-muted-foreground">Operational Daily Wage (₹) *</label>
                    <input type="number" required value={dailyWage} onChange={(e) => setDailyWage(e.target.value)} className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-white" />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs text-muted-foreground">Non-Operational Wage (₹)</label>
                    <input type="number" value={nonOpWage} onChange={(e) => setNonOpWage(e.target.value)} className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-white" />
                  </div>
                </>
              )}
              <div className="space-y-1.5">
                <label className="text-xs text-muted-foreground">Joining Date *</label>
                <input type="date" required value={joiningDate} onChange={(e) => setJoiningDate(e.target.value)} className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-white" />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs text-muted-foreground">Status *</label>
                <select value={status} onChange={(e) => setStatus(e.target.value as DbEmploymentStatus)} className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-white">
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <label className="text-xs text-muted-foreground">Photo (Optional)</label>
                <input type="file" accept="image/*" onChange={(e) => setPhotoFile(e.target.files?.[0] ?? null)} className="text-xs text-muted-foreground" />
              </div>
              <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
                <Button type="button" variant="secondary" size="sm" onClick={() => setModalOpen(false)}>Cancel</Button>
                <Button type="submit" size="sm" disabled={submitting}>{submitting ? "Saving..." : "Save Employee"}</Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
