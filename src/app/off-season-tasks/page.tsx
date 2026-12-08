"use client";

import { useMemo, useState } from "react";
import { CheckCircle2, Plus, Wrench } from "lucide-react";
import {
  Badge,
  Button,
  DataTable,
  PageHeader,
  SearchFilterBar,
  StatCard,
  type Column,
} from "@/components/ui";
import { OFF_SEASON_TASKS } from "@/data/mockData";
import type { OffSeasonTask } from "@/types";

const TASK_CYCLE: OffSeasonTask["status"][] = [
  "Pending",
  "In Progress",
  "Completed",
];

export default function OffSeasonTasksPage() {
  const [tasks, setTasks] = useState<OffSeasonTask[]>(OFF_SEASON_TASKS);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const filtered = useMemo(() => {
    return tasks.filter((t) => {
      const matchesSearch =
        t.title.toLowerCase().includes(search.toLowerCase()) ||
        t.assignedTo.toLowerCase().includes(search.toLowerCase());
      const matchesStatus =
        statusFilter === "ALL" || t.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [tasks, search, statusFilter]);

  const cycleTaskStatus = (id: string) => {
    setTasks((prev) =>
      prev.map((t) => {
        if (t.id !== id) return t;
        const nextIdx = (TASK_CYCLE.indexOf(t.status) + 1) % TASK_CYCLE.length;
        return { ...t, status: TASK_CYCLE[nextIdx] };
      })
    );
  };

  const columns: Column<OffSeasonTask>[] = [
    {
      key: "task",
      header: "Maintenance Task",
      render: (t) => (
        <div>
          <p className="font-semibold text-foreground">{t.title}</p>
          <p className="text-xs text-muted-foreground">{t.category}</p>
        </div>
      ),
    },
    {
      key: "assigned",
      header: "Assigned To",
      render: (t) => (
        <span className="text-sm text-foreground">{t.assignedTo}</span>
      ),
    },
    {
      key: "due",
      header: "Due Date",
      render: (t) => <span className="font-mono text-xs">{t.dueDate}</span>,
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
          onClick={() => cycleTaskStatus(t.id)}
        >
          Update Status
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Off-Season Tasks"
        description="Assign speaker re-coning, cable soldering, truss inspection, and truck maintenance during non-event days."
        actions={
          <Button size="sm">
            <Plus className="h-4 w-4" />
            New Task
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Total Tasks"
          value={tasks.length}
          subtitle="Equipment & fleet upkeep"
          icon={Wrench}
          tone="purple"
        />
        <StatCard
          label="In Progress"
          value={tasks.filter((t) => t.status === "In Progress").length}
          subtitle="Active workshop jobs"
          icon={Wrench}
          tone="sky"
        />
        <StatCard
          label="Completed"
          value={tasks.filter((t) => t.status === "Completed").length}
          subtitle="Ready for dispatch"
          icon={CheckCircle2}
          tone="emerald"
        />
      </div>

      <SearchFilterBar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search task or staff..."
        filterValue={statusFilter}
        onFilterChange={setStatusFilter}
        filterOptions={[
          { label: "All", value: "ALL" },
          { label: "Pending", value: "Pending" },
          { label: "In Progress", value: "In Progress" },
          { label: "Completed", value: "Completed" },
        ]}
      />

      <DataTable
        columns={columns}
        data={filtered}
        keyExtractor={(t) => t.id}
      />
    </div>
  );
}
