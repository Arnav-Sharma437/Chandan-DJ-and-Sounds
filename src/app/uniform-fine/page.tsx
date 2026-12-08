"use client";

import { useMemo, useState } from "react";
import { Plus, ShieldAlert } from "lucide-react";
import {
  Badge,
  Button,
  DataTable,
  PageHeader,
  SearchFilterBar,
  StatCard,
  type Column,
} from "@/components/ui";
import { UNIFORM_FINE_RECORDS, formatINR } from "@/data/mockData";
import type { UniformFineRecord } from "@/types";

export default function UniformFinePage() {
  const [records, setRecords] = useState<UniformFineRecord[]>(
    UNIFORM_FINE_RECORDS
  );
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const filtered = useMemo(() => {
    return records.filter((rec) => {
      const matchesSearch =
        rec.employeeName.toLowerCase().includes(search.toLowerCase()) ||
        rec.itemOrViolation.toLowerCase().includes(search.toLowerCase());
      const matchesStatus =
        statusFilter === "ALL" || rec.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [records, search, statusFilter]);

  const waiveFine = (id: string) => {
    setRecords((prev) =>
      prev.map((r) => (r.id === id ? { ...r, status: "Waived" } : r))
    );
  };

  const columns: Column<UniformFineRecord>[] = [
    {
      key: "employee",
      header: "Staff Member",
      render: (r) => (
        <span className="font-semibold text-foreground">{r.employeeName}</span>
      ),
    },
    {
      key: "category",
      header: "Category",
      render: (r) => <Badge variant="purple">{r.category}</Badge>,
    },
    {
      key: "detail",
      header: "Details & Date",
      render: (r) => (
        <div>
          <p className="text-sm text-foreground">{r.itemOrViolation}</p>
          <p className="font-mono text-xs text-muted-foreground">{r.date}</p>
        </div>
      ),
    },
    {
      key: "amount",
      header: "Fine Amount",
      align: "right",
      render: (r) => (
        <span className="font-semibold text-foreground">
          {formatINR(r.amount)}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      align: "center",
      render: (r) => (
        <Badge
          variant={
            r.status === "Deducted"
              ? "danger"
              : r.status === "Waived"
                ? "success"
                : "warning"
          }
        >
          {r.status}
        </Badge>
      ),
    },
    {
      key: "action",
      header: "Action",
      align: "right",
      render: (r) =>
        r.status === "Pending" ? (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => waiveFine(r.id)}
          >
            Waive Fine
          </Button>
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        ),
    },
  ];

  const pendingAmount = records
    .filter((r) => r.status === "Pending")
    .reduce((s, r) => s + r.amount, 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Uniform & Fine"
        description="Manage crew uniform issuance, dress-code penalties, late arrivals, and gear fines."
        actions={
          <Button size="sm">
            <Plus className="h-4 w-4" />
            Log Entry
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Total Entries"
          value={records.length}
          subtitle="Uniform & discipline log"
          icon={ShieldAlert}
          tone="purple"
        />
        <StatCard
          label="Pending Deductions"
          value={formatINR(pendingAmount)}
          subtitle="Scheduled for next payroll"
          icon={ShieldAlert}
          tone="amber"
        />
        <StatCard
          label="Waived / Issued"
          value={records.filter((r) => r.status === "Waived").length}
          subtitle="Zero-deduction entries"
          icon={ShieldAlert}
          tone="emerald"
        />
      </div>

      <SearchFilterBar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search staff or violation..."
        filterValue={statusFilter}
        onFilterChange={setStatusFilter}
        filterOptions={[
          { label: "All", value: "ALL" },
          { label: "Pending", value: "Pending" },
          { label: "Deducted", value: "Deducted" },
          { label: "Waived", value: "Waived" },
        ]}
      />

      <DataTable
        columns={columns}
        data={filtered}
        keyExtractor={(r) => r.id}
      />
    </div>
  );
}
