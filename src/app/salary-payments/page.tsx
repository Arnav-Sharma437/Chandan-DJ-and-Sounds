"use client";

import { useMemo, useState } from "react";
import { CheckCircle2, Clock, IndianRupee } from "lucide-react";
import {
  Badge,
  Button,
  DataTable,
  PageHeader,
  SearchFilterBar,
  StatCard,
  type Column,
} from "@/components/ui";
import { SALARY_RECORDS, formatINR } from "@/data/mockData";
import type { SalaryRecord } from "@/types";

export default function SalaryPaymentsPage() {
  const [records, setRecords] = useState<SalaryRecord[]>(SALARY_RECORDS);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const filtered = useMemo(() => {
    return records.filter((sal) => {
      const matchesSearch =
        sal.employeeName.toLowerCase().includes(search.toLowerCase()) ||
        sal.role.toLowerCase().includes(search.toLowerCase());
      const matchesStatus =
        statusFilter === "ALL" || sal.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [records, search, statusFilter]);

  const markPaid = (id: string) => {
    setRecords((prev) =>
      prev.map((s) => (s.id === id ? { ...s, status: "Paid" } : s))
    );
  };

  const columns: Column<SalaryRecord>[] = [
    {
      key: "employee",
      header: "Staff Member",
      render: (sal) => (
        <div>
          <p className="font-semibold text-foreground">{sal.employeeName}</p>
          <p className="text-xs text-muted-foreground">
            {sal.role} · {sal.month}
          </p>
        </div>
      ),
    },
    {
      key: "base",
      header: "Base + Bonus",
      align: "right",
      render: (sal) => (
        <div className="text-xs">
          <p className="font-medium text-foreground">
            {formatINR(sal.baseSalary)}
          </p>
          <p className="text-emerald-300">+{formatINR(sal.eventBonus)} bonus</p>
        </div>
      ),
    },
    {
      key: "allowances",
      header: "Petrol",
      align: "right",
      render: (sal) => (
        <span className="text-xs text-sky-300">
          +{formatINR(sal.petrolAllowance)}
        </span>
      ),
    },
    {
      key: "deductions",
      header: "Deductions",
      align: "right",
      render: (sal) => (
        <span className="text-xs text-rose-300">
          -{formatINR(sal.advanceDeduction + sal.fineDeduction)}
        </span>
      ),
    },
    {
      key: "net",
      header: "Net Payable",
      align: "right",
      render: (sal) => (
        <span className="font-bold text-foreground">
          {formatINR(sal.netPayable)}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      align: "center",
      render: (sal) => (
        <Badge
          variant={
            sal.status === "Paid"
              ? "success"
              : sal.status === "Partial"
                ? "info"
                : "warning"
          }
        >
          {sal.status}
        </Badge>
      ),
    },
    {
      key: "action",
      header: "Action",
      align: "right",
      render: (sal) =>
        sal.status !== "Paid" ? (
          <Button size="sm" onClick={() => markPaid(sal.id)}>
            Mark Paid
          </Button>
        ) : (
          <span className="text-xs text-muted-foreground">Settled</span>
        ),
    },
  ];

  const totalNet = records.reduce((s, r) => s + r.netPayable, 0);
  const paidNet = records
    .filter((r) => r.status === "Paid")
    .reduce((s, r) => s + r.netPayable, 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Salary & Payments"
        description="Monthly payroll calculation with event bonuses, petrol allowances, advances, and fines."
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Total Cycle Payroll"
          value={formatINR(totalNet)}
          subtitle="November 2026"
          icon={IndianRupee}
          tone="purple"
        />
        <StatCard
          label="Disbursed"
          value={formatINR(paidNet)}
          subtitle="Completed payouts"
          icon={CheckCircle2}
          tone="emerald"
        />
        <StatCard
          label="Pending Payout"
          value={formatINR(totalNet - paidNet)}
          subtitle="Awaiting release"
          icon={Clock}
          tone="amber"
        />
      </div>

      <SearchFilterBar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search staff or role..."
        filterValue={statusFilter}
        onFilterChange={setStatusFilter}
        filterOptions={[
          { label: "All", value: "ALL" },
          { label: "Paid", value: "Paid" },
          { label: "Pending", value: "Pending" },
          { label: "Partial", value: "Partial" },
        ]}
      />

      <DataTable
        columns={columns}
        data={filtered}
        keyExtractor={(s) => s.id}
      />
    </div>
  );
}
