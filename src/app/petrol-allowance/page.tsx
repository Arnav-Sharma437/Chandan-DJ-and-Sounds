"use client";

import { useMemo, useState } from "react";
import { Check, Fuel, IndianRupee } from "lucide-react";
import {
  Badge,
  Button,
  DataTable,
  PageHeader,
  SearchFilterBar,
  StatCard,
  type Column,
} from "@/components/ui";
import { PETROL_ALLOWANCES, formatINR } from "@/data/mockData";
import type { PetrolAllowanceRecord } from "@/types";

export default function PetrolAllowancePage() {
  const [records, setRecords] = useState<PetrolAllowanceRecord[]>(
    PETROL_ALLOWANCES
  );
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const filtered = useMemo(() => {
    return records.filter((rec) => {
      const matchesSearch =
        rec.employeeName.toLowerCase().includes(search.toLowerCase()) ||
        rec.route.toLowerCase().includes(search.toLowerCase());
      const matchesStatus =
        statusFilter === "ALL" || rec.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [records, search, statusFilter]);

  const approveClaim = (id: string) => {
    setRecords((prev) =>
      prev.map((r) => (r.id === id ? { ...r, status: "Approved" } : r))
    );
  };

  const columns: Column<PetrolAllowanceRecord>[] = [
    {
      key: "employee",
      header: "Staff & Vehicle",
      render: (r) => (
        <div>
          <p className="font-semibold text-foreground">{r.employeeName}</p>
          <p className="text-xs text-muted-foreground">{r.vehicle}</p>
        </div>
      ),
    },
    {
      key: "route",
      header: "Route & Date",
      render: (r) => (
        <div>
          <p className="text-sm text-foreground">{r.route}</p>
          <p className="font-mono text-xs text-muted-foreground">{r.date}</p>
        </div>
      ),
    },
    {
      key: "distance",
      header: "Distance",
      align: "right",
      render: (r) => <span className="font-mono text-xs">{r.distanceKm} km</span>,
    },
    {
      key: "amount",
      header: "Claim",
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
            r.status === "Paid"
              ? "success"
              : r.status === "Approved"
                ? "purple"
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
          <Button size="sm" onClick={() => approveClaim(r.id)}>
            <Check className="h-3.5 w-3.5" />
            Approve
          </Button>
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        ),
    },
  ];

  const totalKm = records.reduce((s, r) => s + r.distanceKm, 0);
  const totalAmount = records.reduce((s, r) => s + r.amount, 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Petrol Allowance"
        description="Approve staff site-recce and event-commute fuel reimbursements (₹15/km standard)."
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Total Distance Logged"
          value={`${totalKm} km`}
          subtitle="Site recce & event travel"
          icon={Fuel}
          tone="purple"
        />
        <StatCard
          label="Total Claims"
          value={formatINR(totalAmount)}
          subtitle="December 2026"
          icon={IndianRupee}
          tone="sky"
        />
        <StatCard
          label="Pending Approval"
          value={records.filter((r) => r.status === "Pending").length}
          subtitle="Awaiting verification"
          icon={Check}
          tone="amber"
        />
      </div>

      <SearchFilterBar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search staff or route..."
        filterValue={statusFilter}
        onFilterChange={setStatusFilter}
        filterOptions={[
          { label: "All", value: "ALL" },
          { label: "Pending", value: "Pending" },
          { label: "Approved", value: "Approved" },
          { label: "Paid", value: "Paid" },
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
