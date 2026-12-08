"use client";

import { useMemo, useState } from "react";
import { CalendarCheck, Check, Clock, X } from "lucide-react";
import {
  Badge,
  Button,
  DataTable,
  PageHeader,
  SearchFilterBar,
  StatCard,
  type Column,
} from "@/components/ui";
import { LEAVE_REQUESTS } from "@/data/mockData";
import type { LeaveRequest, LeaveStatus } from "@/types";

export default function LeaveManagementPage() {
  const [requests, setRequests] = useState<LeaveRequest[]>(LEAVE_REQUESTS);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const filtered = useMemo(() => {
    return requests.filter((req) => {
      const matchesSearch =
        req.employeeName.toLowerCase().includes(search.toLowerCase()) ||
        req.reason.toLowerCase().includes(search.toLowerCase());
      const matchesStatus =
        statusFilter === "ALL" || req.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [requests, search, statusFilter]);

  const updateStatus = (id: string, status: LeaveStatus) => {
    setRequests((prev) =>
      prev.map((r) => (r.id === id ? { ...r, status } : r))
    );
  };

  const columns: Column<LeaveRequest>[] = [
    {
      key: "employee",
      header: "Staff Member",
      render: (r) => (
        <div>
          <p className="font-semibold text-foreground">{r.employeeName}</p>
          <p className="text-xs text-muted-foreground">{r.role}</p>
        </div>
      ),
    },
    {
      key: "type",
      header: "Type",
      render: (r) => <Badge variant="purple">{r.leaveType}</Badge>,
    },
    {
      key: "dates",
      header: "Dates",
      render: (r) => (
        <div className="text-xs">
          <p className="font-mono text-foreground">
            {r.fromDate} → {r.toDate}
          </p>
          <p className="text-muted-foreground">{r.days} day(s)</p>
        </div>
      ),
    },
    {
      key: "reason",
      header: "Reason",
      render: (r) => (
        <span className="text-xs text-muted-foreground">{r.reason}</span>
      ),
    },
    {
      key: "status",
      header: "Status",
      align: "center",
      render: (r) => (
        <Badge
          variant={
            r.status === "Approved"
              ? "success"
              : r.status === "Rejected"
                ? "danger"
                : "warning"
          }
        >
          {r.status}
        </Badge>
      ),
    },
    {
      key: "actions",
      header: "Decision",
      align: "right",
      render: (r) =>
        r.status === "Pending" ? (
          <div className="inline-flex items-center gap-1.5">
            <Button
              size="sm"
              onClick={() => updateStatus(r.id, "Approved")}
            >
              <Check className="h-3.5 w-3.5" />
              Approve
            </Button>
            <Button
              variant="danger"
              size="sm"
              onClick={() => updateStatus(r.id, "Rejected")}
            >
              <X className="h-3.5 w-3.5" />
              Reject
            </Button>
          </div>
        ) : (
          <span className="text-xs text-muted-foreground">Reviewed</span>
        ),
    },
  ];

  const pendingCount = requests.filter((r) => r.status === "Pending").length;
  const approvedCount = requests.filter((r) => r.status === "Approved").length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Leave Management"
        description="Review casual, sick, and emergency leave requests before event crew dispatch."
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Total Requests"
          value={requests.length}
          subtitle="Current month"
          icon={CalendarCheck}
          tone="purple"
        />
        <StatCard
          label="Pending Review"
          value={pendingCount}
          subtitle="Requires manager action"
          icon={Clock}
          tone="amber"
        />
        <StatCard
          label="Approved"
          value={approvedCount}
          subtitle="Roster adjusted"
          icon={Check}
          tone="emerald"
        />
      </div>

      <SearchFilterBar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search staff or leave reason..."
        filterValue={statusFilter}
        onFilterChange={setStatusFilter}
        filterOptions={[
          { label: "All", value: "ALL" },
          { label: "Pending", value: "Pending" },
          { label: "Approved", value: "Approved" },
          { label: "Rejected", value: "Rejected" },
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
