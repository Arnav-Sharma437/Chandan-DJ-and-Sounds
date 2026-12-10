"use client";

import { Suspense, useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Plus,
  RefreshCw,
  Wrench,
  X,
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
import { createClient } from "@/lib/supabase/client";
import { createNotifications } from "@/lib/supabase/notifications";
import type {
  DbOffSeasonTask,
  DbTaskCategory,
  DbTaskPriority,
  DbTaskStatus,
  SimpleEmployeeOption,
} from "@/types/operations";

const CATEGORY_OPTIONS: Array<{ value: DbTaskCategory; label: string }> = [
  { value: "Warehouse", label: "Cleaning / Warehouse" },
  { value: "Speaker Maintenance", label: "Repair / Speaker Maintenance" },
  { value: "Cable & Truss Check", label: "Maintenance / Cable & Truss" },
  { value: "Vehicle Service", label: "Other / Vehicle Service" },
];

const TASK_CYCLE: DbTaskStatus[] = ["Pending", "In Progress", "Completed"];

function OffSeasonTasksContent() {
  const todayStr = new Date().toISOString().slice(0, 10);

  const [tasks, setTasks] = useState<DbOffSeasonTask[]>([]);
  const [employees, setEmployees] = useState<SimpleEmployeeOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<DbTaskCategory>("Warehouse");
  const [dueDate, setDueDate] = useState(todayStr);
  const [priority, setPriority] = useState<DbTaskPriority>("Medium");
  const [notes, setNotes] = useState("");
  const [selectedEmpIds, setSelectedEmpIds] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    const supabase = createClient();
    const [taskRes, empRes] = await Promise.all([
      supabase
        .from("off_season_tasks")
        .select(
          "*, employee:employees(id, profile_id, employee_code, full_name)"
        )
        .order("due_date", { ascending: true }),
      supabase
        .from("employees")
        .select("id, profile_id, employee_code, full_name, status")
        .order("full_name", { ascending: true }),
    ]);

    if (taskRes.error) throw new Error(taskRes.error.message);
    if (empRes.error) throw new Error(empRes.error.message);

    return {
      tasks: (taskRes.data ?? []) as DbOffSeasonTask[],
      employees: (empRes.data ?? []) as SimpleEmployeeOption[],
    };
  }, []);

  const refreshData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await loadData();
      setTasks(res.tasks);
      setEmployees(res.employees);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load off-season tasks."
      );
    } finally {
      setLoading(false);
    }
  }, [loadData]);

  useEffect(() => {
    let cancelled = false;
    loadData()
      .then((res) => {
        if (!cancelled) {
          setTasks(res.tasks);
          setEmployees(res.employees);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Failed to load off-season tasks."
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [loadData]);

  const showSuccess = (msg: string) => {
    setSuccessMessage(msg);
    setTimeout(() => {
      setSuccessMessage((curr) => (curr === msg ? null : curr));
    }, 4000);
  };

  const toggleEmpSelection = (id: string) => {
    setSelectedEmpIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleCreateTask = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    if (!title.trim()) {
      setError("Task title is required.");
      return;
    }
    if (selectedEmpIds.length === 0) {
      setError("Select at least one employee.");
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Admin session expired.");

      const rows = selectedEmpIds.map((empId) => ({
        title: title.trim(),
        category,
        assigned_employee_id: empId,
        due_date: dueDate,
        priority,
        status: "Pending" as DbTaskStatus,
        notes: notes.trim() || null,
        created_by: user.id,
      }));

      const { error: insErr } = await supabase
        .from("off_season_tasks")
        .insert(rows);

      if (insErr) throw new Error(insErr.message);

      const profileIds = employees
        .filter((emp) => selectedEmpIds.includes(emp.id))
        .map((emp) => emp.profile_id);

      await createNotifications({
        recipientProfileIds: profileIds,
        title: `New Off-Season Task Assigned`,
        message: `${title.trim()} (${category}) — Due ${dueDate}.`,
        type: "task_assignment",
        entityType: "off_season_task",
      });

      setModalOpen(false);
      await refreshData();
      showSuccess(
        `Assigned "${title.trim()}" to ${selectedEmpIds.length} employee(s).`
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to create task."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const cycleTaskStatus = async (task: DbOffSeasonTask) => {
    const nextStatus =
      TASK_CYCLE[(TASK_CYCLE.indexOf(task.status) + 1) % TASK_CYCLE.length];
    setError(null);
    try {
      const supabase = createClient();
      const { error: updErr } = await supabase
        .from("off_season_tasks")
        .update({ status: nextStatus })
        .eq("id", task.id);

      if (updErr) throw new Error(updErr.message);
      await refreshData();
      showSuccess(`Task marked as ${nextStatus}.`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update task status."
      );
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((t) => {
      const matchesStatus =
        statusFilter === "ALL" || t.status === statusFilter;
      const matchesSearch =
        !q ||
        t.title.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        (t.employee?.full_name ?? "").toLowerCase().includes(q) ||
        (t.notes ?? "").toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [tasks, search, statusFilter]);

  const columns: Column<DbOffSeasonTask>[] = [
    {
      key: "task",
      header: "Task & Category",
      render: (t) => (
        <div className="max-w-[260px]">
          <p className="font-semibold text-foreground">{t.title}</p>
          <p className="text-xs text-violet-700">
            {CATEGORY_OPTIONS.find((c) => c.value === t.category)?.label ??
              t.category}
          </p>
          {t.notes && (
            <p className="truncate text-xs text-muted-foreground">{t.notes}</p>
          )}
        </div>
      ),
    },
    {
      key: "employee",
      header: "Assigned To",
      render: (t) => (
        <div>
          <p className="text-sm font-medium text-foreground">
            {t.employee?.full_name ?? "Unassigned"}
          </p>
          <p className="font-mono text-xs text-muted-foreground">
            {t.employee?.employee_code ?? "—"}
          </p>
        </div>
      ),
    },
    {
      key: "due",
      header: "Due Date",
      render: (t) => <span className="font-mono text-xs">{t.due_date}</span>,
    },
    {
      key: "priority",
      header: "Priority",
      align: "center",
      render: (t) => (
        <Badge
          variant={
            t.priority === "High"
              ? "danger"
              : t.priority === "Medium"
                ? "warning"
                : "default"
          }
        >
          {t.priority}
        </Badge>
      ),
    },
    {
      key: "status",
      header: "Status",
      align: "center",
      render: (t) => (
        <Badge
          variant={
            t.status === "Completed"
              ? "success"
              : t.status === "In Progress"
                ? "purple"
                : "warning"
          }
        >
          {t.status}
        </Badge>
      ),
    },
    {
      key: "action",
      header: "Action",
      align: "right",
      render: (t) => (
        <Button
          variant="secondary"
          size="sm"
          onClick={() => void cycleTaskStatus(t)}
        >
          Cycle Status
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Off-Season Tasks"
        description="Assign store cleaning, repair, maintenance, and equipment tasks to one or multiple employees."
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
                setTitle("");
                setCategory("Warehouse");
                setDueDate(todayStr);
                setPriority("Medium");
                setNotes("");
                setSelectedEmpIds([]);
                setModalOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              New Task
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

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Pending Tasks"
          value={tasks.filter((t) => t.status === "Pending").length}
          subtitle="Awaiting start"
          icon={Wrench}
          tone="amber"
        />
        <StatCard
          label="In Progress"
          value={tasks.filter((t) => t.status === "In Progress").length}
          subtitle="Active workshop jobs"
          icon={Wrench}
          tone="purple"
        />
        <StatCard
          label="Completed"
          value={tasks.filter((t) => t.status === "Completed").length}
          subtitle="Finished maintenance"
          icon={CheckCircle2}
          tone="emerald"
        />
      </div>

      <SearchFilterBar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search task, category, or employee..."
        filterValue={statusFilter}
        onFilterChange={setStatusFilter}
        filterOptions={[
          { label: "All", value: "ALL" },
          { label: "Pending", value: "Pending" },
          { label: "In Progress", value: "In Progress" },
          { label: "Completed", value: "Completed" },
        ]}
      />

      {loading ? (
        <div className="flex items-center justify-center rounded-xl border border-border bg-surface/95 py-16 text-sm text-muted-foreground">
          Loading off-season tasks from Supabase...
        </div>
      ) : (
        <DataTable
          columns={columns}
          data={filtered}
          keyExtractor={(t) => t.id}
          emptyMessage="No off-season tasks match your filters."
        />
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-border bg-surface shadow-2xl">
            <div className="flex items-center justify-between border-b border-border px-6 py-4">
              <div>
                <h2 className="text-lg font-semibold text-foreground">
                  Create Off-Season Task
                </h2>
                <p className="text-xs text-muted-foreground">
                  Assign to one or multiple active employees.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateTask} className="space-y-4 p-6">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">
                  Task Title *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Clean & inspect JBL subwoofers"
                  className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted-foreground">
                    Category *
                  </label>
                  <select
                    value={category}
                    onChange={(e) =>
                      setCategory(e.target.value as DbTaskCategory)
                    }
                    className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-2.5 text-xs text-foreground"
                  >
                    {CATEGORY_OPTIONS.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted-foreground">
                    Task Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-xs text-foreground"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted-foreground">
                    Priority
                  </label>
                  <select
                    value={priority}
                    onChange={(e) =>
                      setPriority(e.target.value as DbTaskPriority)
                    }
                    className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-xs text-foreground"
                  >
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">
                  Description / Notes
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Instructions for store work..."
                  className="w-full rounded-lg border border-border bg-surface-elevated px-3 py-2 text-sm text-foreground"
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-medium text-muted-foreground">
                  Assign Employees ({selectedEmpIds.length} selected) *
                </label>
                <div className="grid max-h-44 gap-2 overflow-y-auto rounded-xl border border-border bg-surface-elevated/50 p-3 sm:grid-cols-2">
                  {employees
                    .filter((e) => e.status === "Active")
                    .map((emp) => {
                      const checked = selectedEmpIds.includes(emp.id);
                      return (
                        <button
                          key={emp.id}
                          type="button"
                          onClick={() => toggleEmpSelection(emp.id)}
                          className={`flex items-center justify-between rounded-lg border px-3 py-2 text-left text-xs cursor-pointer ${
                            checked
                              ? "border-brand bg-brand/15 text-foreground"
                              : "border-border bg-surface text-muted-foreground"
                          }`}
                        >
                          <span className="truncate">{emp.full_name}</span>
                          {checked && (
                            <Check className="h-3.5 w-3.5 text-violet-400" />
                          )}
                        </button>
                      );
                    })}
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-border pt-4">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={submitting}>
                  {submitting ? "Assigning..." : "Create & Assign"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function OffSeasonTasksPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center rounded-xl border border-border bg-surface/95 py-16 text-sm text-muted-foreground">
          Loading off-season tasks...
        </div>
      }
    >
      <OffSeasonTasksContent />
    </Suspense>
  );
}
