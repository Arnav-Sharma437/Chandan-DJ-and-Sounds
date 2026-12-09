"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, ClipboardCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useEmployeePortal } from "@/components/layout/EmployeeShell";
import { PageHeader } from "@/components/ui/PageHeader";
import { Badge } from "@/components/ui/Badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import type { DbOffSeasonTask, DbTaskStatus } from "@/types/operations";

export default function EmployeeTasksPage() {
  const { context } = useEmployeePortal();
  const employee = context?.employee;

  const [tasks, setTasks] = useState<DbOffSeasonTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadTasks = useCallback(async () => {
    if (!employee) return;
    const supabase = createClient();
    const { data, error: fetchError } = await supabase
      .from("off_season_tasks")
      .select("*")
      .eq("assigned_employee_id", employee.id)
      .order("due_date", { ascending: true });

    if (fetchError) {
      setError(fetchError.message);
    } else {
      setTasks((data ?? []) as DbOffSeasonTask[]);
    }
    setLoading(false);
  }, [employee]);

  useEffect(() => {
    if (!employee) return;
    let cancelled = false;
    const supabase = createClient();

    supabase
      .from("off_season_tasks")
      .select("*")
      .eq("assigned_employee_id", employee.id)
      .order("due_date", { ascending: true })
      .then(({ data, error: fetchError }) => {
        if (cancelled) return;
        if (fetchError) {
          setError(fetchError.message);
        } else {
          setTasks((data ?? []) as DbOffSeasonTask[]);
        }
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [employee]);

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
        title="My Tasks"
        description="View off-season store, maintenance, and equipment tasks assigned to you and update progress."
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

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ClipboardCheck className="h-4 w-4 text-brand-light" />
            Assigned Tasks ({tasks.length})
          </CardTitle>
          <CardDescription>
            Update status to Pending, In Progress, or Completed as you work
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {loading ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Loading your tasks...
            </p>
          ) : tasks.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No off-season tasks assigned to you yet.
            </p>
          ) : (
            tasks.map((task) => (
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
                    Assigned: {task.created_at.slice(0, 10)} &bull; Due:{" "}
                    {task.due_date}
                  </p>
                  {task.notes && (
                    <p className="text-xs text-foreground/80">{task.notes}</p>
                  )}
                </div>

                <div className="flex items-center gap-2">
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
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
