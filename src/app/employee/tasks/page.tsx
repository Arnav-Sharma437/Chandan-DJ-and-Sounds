"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  Plus,
  RefreshCw,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useEmployeePortal } from "@/components/layout/EmployeeShell";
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
import type {
  DbTaskCategory,
  DbTaskPriority,
  DbTaskStatus,
} from "@/types/operations";

interface SharedTaskRow {
  id: string;
  title: string;
  category: DbTaskCategory;
  assigned_employee_id: string | null;
  assigned_employee_name: string | null;
  due_date: string;
  priority: DbTaskPriority;
  status: DbTaskStatus;
  notes: string | null;
  created_by: string;
  creator_name: string | null;
  created_at: string;
}

interface StaffOption {
  id: string;
  full_name: string;
}

export default function EmployeeTasksPage() {
  const { context } = useEmployeePortal();
  const employee = context?.employee;
  const userId = context?.userId;

  const today = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const [tasks, setTasks] = useState<SharedTaskRow[]>([]);
  const [staffList, setStaffList] = useState<StaffOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<DbTaskCategory>("Speaker Maintenance");
  const [assignedEmployeeId, setAssignedEmployeeId] = useState("");
  const [dueDate, setDueDate] = useState(today);
  const [priority, setPriority] = useState<DbTaskPriority>("Medium");
  const [notes, setNotes] = useState("");

  const fetchTasksAndStaff = useCallback(async () => {
    const supabase = createClient();
    const [tasksRes, staffRes] = await Promise.all([
      supabase.rpc("get_all_shared_tasks"),
      supabase.rpc("get_active_staff_directory"),
    ]);

    if (tasksRes.error) throw new Error(tasksRes.error.message);
    if (staffRes.error) throw new Error(staffRes.error.message);

    return {
      tasks: (tasksRes.data ?? []) as SharedTaskRow[],
      staff: (staffRes.data ?? []) as StaffOption[],
    };
  }, []);

  const loadTasks = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchTasksAndStaff();
      setTasks(res.tasks);
      setStaffList(res.staff);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load tasks.");
    } finally {
      setLoading(false);
    }
  }, [fetchTasksAndStaff]);

  useEffect(() => {
    if (!employee) return;
    let cancelled = false;
    fetchTasksAndStaff()
      .then((res) => {
        if (!cancelled) {
          setTasks(res.tasks);
          setStaffList(res.staff);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load tasks."
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [employee, fetchTasksAndStaff]);

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId) return;
    if (!title.trim()) {
      setError("Task title is required.");
      return;
    }

    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      const supabase = createClient();
      const { error: insertError } = await supabase
        .from("off_season_tasks")
        .insert({
          title: title.trim(),
          category,
          assigned_employee_id: assignedEmployeeId || null,
          due_date: dueDate,
          priority,
          notes: notes.trim() || null,
          created_by: userId,
        });

      if (insertError) throw new Error(insertError.message);

      setTitle("");
      setAssignedEmployeeId("");
      setNotes("");
      setShowAddForm(false);
      setSuccess("Task added and visible to all staff.");
      await loadTasks();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create task.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (taskId: string, nextStatus: DbTaskStatus) => {
    setError(null);
    setSuccess(null);
    setUpdatingId(taskId);

    try {
      const supabase = createClient();
      const { error: updateError } = await supabase
        .from("off_season_tasks")
        .update({ status: nextStatus })
        .eq("id", taskId);

      if (updateError) {
        throw new Error(updateError.message);
      }

      setSuccess(`Task status updated to "${nextStatus}".`);
      await loadTasks();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update task status."
      );
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Team Tasks"
        description="View all tasks across the team, see who each task is assigned to, or add a new task."
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void loadTasks()}
              disabled={loading}
            >
              <RefreshCw
                className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
              />
              Refresh
            </Button>
            <Button size="sm" onClick={() => setShowAddForm((v) => !v)}>
              <Plus className="h-4 w-4" />
              {showAddForm ? "Close" : "Add Task"}
            </Button>
          </div>
        }
      />

      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-sm text-rose-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-sm text-emerald-800">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
          <span>{success}</span>
        </div>
      )}

      {showAddForm && (
        <Card>
          <CardHeader>
            <CardTitle>Add New Task</CardTitle>
            <CardDescription>
              Tasks added here are visible to everyone in the team.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={handleCreateTask}
              className="grid gap-4 sm:grid-cols-2"
            >
              <div className="space-y-1.5 sm:col-span-2">
                <label className="text-xs font-medium text-muted-foreground">
                  Task Title *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Clean JBL tops, check mixer cables..."
                  className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">
                  Category
                </label>
                <select
                  value={category}
                  onChange={(e) =>
                    setCategory(e.target.value as DbTaskCategory)
                  }
                  className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground"
                >
                  <option value="Speaker Maintenance">Speaker Maintenance</option>
                  <option value="Cable & Truss Check">Cable &amp; Truss Check</option>
                  <option value="Vehicle Service">Vehicle Service</option>
                  <option value="Warehouse">Warehouse</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">
                  Assign To
                </label>
                <select
                  value={assignedEmployeeId}
                  onChange={(e) => setAssignedEmployeeId(e.target.value)}
                  className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground"
                >
                  <option value="">All / Unassigned</option>
                  {staffList.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.full_name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">
                  Due Date *
                </label>
                <input
                  type="date"
                  required
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground"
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
                  className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground"
                >
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                </select>
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <label className="text-xs font-medium text-muted-foreground">
                  Notes (Optional)
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Instructions or details..."
                  className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground"
                />
              </div>

              <div className="sm:col-span-2 flex justify-end gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setShowAddForm(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={submitting}>
                  {submitting ? "Adding..." : "Save Task"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ClipboardCheck className="h-4 w-4 text-brand-light" />
            All Team Tasks ({tasks.length})
          </CardTitle>
          <CardDescription>
            Everyone can view all tasks and see who each task is assigned to.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {loading ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Loading tasks...
            </p>
          ) : tasks.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No tasks added yet. Click &quot;Add Task&quot; to create one.
            </p>
          ) : (
            tasks.map((task) => {
              const canUpdate =
                task.assigned_employee_id === employee?.id ||
                task.created_by === userId;
              return (
                <div
                  key={task.id}
                  className="flex flex-col gap-3 rounded-xl border border-border bg-surface-elevated p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-foreground">
                        {task.title}
                      </p>
                      <Badge variant="purple">{task.category}</Badge>
                      <Badge
                        variant={
                          task.priority === "High"
                            ? "danger"
                            : task.priority === "Medium"
                              ? "warning"
                              : "default"
                        }
                      >
                        {task.priority}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Assigned to:{" "}
                      <span className="font-semibold text-foreground">
                        {task.assigned_employee_name ?? "All / Unassigned"}
                      </span>{" "}
                      &bull; Due: {task.due_date}
                      {task.creator_name ? ` · Added by ${task.creator_name}` : ""}
                    </p>
                    {task.notes && (
                      <p className="text-xs text-foreground/80">{task.notes}</p>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {canUpdate ? (
                      <select
                        value={task.status}
                        disabled={updatingId === task.id}
                        onChange={(e) =>
                          handleStatusChange(
                            task.id,
                            e.target.value as DbTaskStatus
                          )
                        }
                        className="h-9 rounded-lg border border-border bg-surface px-3 text-xs font-medium text-foreground"
                      >
                        <option value="Pending">Pending</option>
                        <option value="In Progress">In Progress</option>
                        <option value="Completed">Completed</option>
                      </select>
                    ) : (
                      <Badge
                        variant={
                          task.status === "Completed"
                            ? "success"
                            : task.status === "In Progress"
                              ? "info"
                              : "warning"
                        }
                      >
                        {task.status}
                      </Badge>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </CardContent>
      </Card>
    </div>
  );
}
