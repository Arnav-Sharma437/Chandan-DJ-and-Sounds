"use client";

import { useMemo, useState } from "react";
import { Phone, UserPlus, Users } from "lucide-react";
import {
  Badge,
  Button,
  DataTable,
  PageHeader,
  SearchFilterBar,
  StatCard,
  type Column,
} from "@/components/ui";
import { EMPLOYEES, formatINR } from "@/data/mockData";
import type { Employee } from "@/types";

export default function EmployeesPage() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const filtered = useMemo(() => {
    return EMPLOYEES.filter((emp) => {
      const matchesSearch =
        emp.name.toLowerCase().includes(search.toLowerCase()) ||
        emp.role.toLowerCase().includes(search.toLowerCase()) ||
        emp.code.toLowerCase().includes(search.toLowerCase());
      const matchesStatus =
        statusFilter === "ALL" || emp.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [search, statusFilter]);

  const columns: Column<Employee>[] = [
    {
      key: "name",
      header: "Employee",
      render: (emp) => (
        <div>
          <p className="font-semibold text-foreground">{emp.name}</p>
          <p className="font-mono text-xs text-muted-foreground">{emp.code}</p>
        </div>
      ),
    },
    {
      key: "role",
      header: "Role",
      render: (emp) => <Badge variant="purple">{emp.role}</Badge>,
    },
    {
      key: "phone",
      header: "Contact",
      render: (emp) => (
        <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
          <Phone className="h-3.5 w-3.5 text-violet-400" />
          {emp.phone}
        </span>
      ),
    },
    {
      key: "gear",
      header: "Primary Gear / Rig",
      render: (emp) => (
        <span className="text-xs text-muted-foreground">{emp.assignedGear}</span>
      ),
    },
    {
      key: "salary",
      header: "Base Salary",
      align: "right",
      render: (emp) => (
        <span className="font-semibold text-foreground">
          {formatINR(emp.baseSalary)}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      align: "center",
      render: (emp) => (
        <Badge
          variant={
            emp.status === "Active"
              ? "success"
              : emp.status === "On Leave"
                ? "warning"
                : "default"
          }
        >
          {emp.status}
        </Badge>
      ),
    },
  ];

  const activeCount = EMPLOYEES.filter((e) => e.status === "Active").length;
  const totalPayroll = EMPLOYEES.reduce((sum, e) => sum + e.baseSalary, 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Employees"
        description="Manage DJs, sound engineers, lighting technicians, drivers, and roadie crew."
        actions={
          <Button size="sm">
            <UserPlus className="h-4 w-4" />
            Add Staff Member
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Total Roster"
          value={EMPLOYEES.length}
          subtitle="Full-time crew members"
          icon={Users}
          tone="purple"
        />
        <StatCard
          label="Active Duty"
          value={activeCount}
          subtitle="Available for event dispatch"
          icon={Users}
          tone="emerald"
        />
        <StatCard
          label="Monthly Base Payroll"
          value={formatINR(totalPayroll)}
          subtitle="Excluding event bonuses"
          icon={Users}
          tone="sky"
        />
      </div>

      <SearchFilterBar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search by name, ID, or role..."
        filterValue={statusFilter}
        onFilterChange={setStatusFilter}
        filterOptions={[
          { label: "All", value: "ALL" },
          { label: "Active", value: "Active" },
          { label: "On Leave", value: "On Leave" },
        ]}
      />

      <DataTable
        columns={columns}
        data={filtered}
        keyExtractor={(emp) => emp.id}
        emptyMessage="No employees match your search or filter."
      />
    </div>
  );
}
