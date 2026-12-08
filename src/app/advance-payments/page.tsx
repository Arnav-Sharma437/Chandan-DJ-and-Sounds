"use client";

import { useMemo, useState } from "react";
import { HandCoins, IndianRupee, Plus } from "lucide-react";
import {
  Badge,
  Button,
  DataTable,
  PageHeader,
  SearchFilterBar,
  StatCard,
  type Column,
} from "@/components/ui";
import { ADVANCE_PAYMENTS, formatINR } from "@/data/mockData";
import type { AdvancePayment } from "@/types";

export default function AdvancePaymentsPage() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const filtered = useMemo(() => {
    return ADVANCE_PAYMENTS.filter((item) => {
      const matchesSearch =
        item.employeeName.toLowerCase().includes(search.toLowerCase()) ||
        item.reason.toLowerCase().includes(search.toLowerCase());
      const matchesStatus =
        statusFilter === "ALL" || item.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [search, statusFilter]);

  const columns: Column<AdvancePayment>[] = [
    {
      key: "employee",
      header: "Staff Member",
      render: (item) => (
        <div>
          <p className="font-semibold text-foreground">{item.employeeName}</p>
          <p className="text-xs text-muted-foreground">{item.role}</p>
        </div>
      ),
    },
    {
      key: "reason",
      header: "Reason & Date",
      render: (item) => (
        <div>
          <p className="text-sm text-foreground">{item.reason}</p>
          <p className="font-mono text-xs text-muted-foreground">{item.date}</p>
        </div>
      ),
    },
    {
      key: "amount",
      header: "Advance Given",
      align: "right",
      render: (item) => (
        <span className="font-semibold">{formatINR(item.amount)}</span>
      ),
    },
    {
      key: "recovered",
      header: "Recovered",
      align: "right",
      render: (item) => (
        <span className="text-emerald-300">{formatINR(item.recovered)}</span>
      ),
    },
    {
      key: "balance",
      header: "Remaining",
      align: "right",
      render: (item) => (
        <span className="font-semibold text-amber-300">
          {formatINR(item.amount - item.recovered)}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      align: "center",
      render: (item) => (
        <Badge
          variant={
            item.status === "Settled"
              ? "success"
              : item.status === "Partially Recovered"
                ? "info"
                : "warning"
          }
        >
          {item.status}
        </Badge>
      ),
    },
  ];

  const totalGiven = ADVANCE_PAYMENTS.reduce((s, a) => s + a.amount, 0);
  const totalRecovered = ADVANCE_PAYMENTS.reduce((s, a) => s + a.recovered, 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Advance Payments"
        description="Track staff salary advances and monthly payroll recovery balances."
        actions={
          <Button size="sm">
            <Plus className="h-4 w-4" />
            Record Advance
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Total Disbursed"
          value={formatINR(totalGiven)}
          subtitle="Active advance ledger"
          icon={HandCoins}
          tone="purple"
        />
        <StatCard
          label="Recovered"
          value={formatINR(totalRecovered)}
          subtitle="Deducted via payroll"
          icon={IndianRupee}
          tone="emerald"
        />
        <StatCard
          label="Pending Recovery"
          value={formatINR(totalGiven - totalRecovered)}
          subtitle="Outstanding balance"
          icon={IndianRupee}
          tone="amber"
        />
      </div>

      <SearchFilterBar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search staff or reason..."
        filterValue={statusFilter}
        onFilterChange={setStatusFilter}
        filterOptions={[
          { label: "All", value: "ALL" },
          { label: "Pending Recovery", value: "Pending Recovery" },
          { label: "Partially Recovered", value: "Partially Recovered" },
          { label: "Settled", value: "Settled" },
        ]}
      />

      <DataTable
        columns={columns}
        data={filtered}
        keyExtractor={(a) => a.id}
      />
    </div>
  );
}
