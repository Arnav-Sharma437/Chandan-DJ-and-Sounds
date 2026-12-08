"use client";

import { useMemo, useState } from "react";
import { Clock, UserCheck, UserX } from "lucide-react";
import {
  Badge,
  Button,
  DataTable,
  PageHeader,
  SearchFilterBar,
  StatCard,
  type Column,
} from "@/components/ui";
import { ATTENDANCE_RECORDS } from "@/data/mockData";
import type { AttendanceRecord, AttendanceStatus } from "@/types";

const STATUS_CYCLE: AttendanceStatus[] = [
  "Present",
  "On Event",
  "Half Day",
  "Absent",
];

export default function AttendancePage() {
  const [records, setRecords] = useState<AttendanceRecord[]>(ATTENDANCE_RECORDS);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const filtered = useMemo(() => {
    return records.filter((rec) => {
      const matchesSearch =
        rec.employeeName.toLowerCase().includes(search.toLowerCase()) ||
        rec.site.toLowerCase().includes(search.toLowerCase());
      const matchesStatus =
        statusFilter === "ALL" || rec.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [records, search, statusFilter]);

  const cycleStatus = (id: string) => {
    setRecords((prev) =>
      prev.map((rec) => {
        if (rec.id !== id) return rec;
        const nextIdx = (STATUS_CYCLE.indexOf(rec.status) + 1) % STATUS_CYCLE.length;
        return { ...rec, status: STATUS_CYCLE[nextIdx] };
      })
    );
  };

  const columns: Column<AttendanceRecord>[] = [
    {
      key: "employee",
      header: "Staff Member",
      render: (rec) => (
        <div>
          <p className="font-semibold text-foreground">{rec.employeeName}</p>
          <p className="text-xs text-muted-foreground">{rec.role}</p>
        </div>
      ),
    },
    {
      key: "site",
      header: "Duty Site / Location",
      render: (rec) => (
        <span className="text-xs text-muted-foreground">{rec.site}</span>
      ),
    },
    {
      key: "checkIn",
      header: "Check In",
      render: (rec) => <span className="font-mono text-xs">{rec.checkIn}</span>,
    },
    {
      key: "checkOut",
      header: "Check Out",
      render: (rec) => <span className="font-mono text-xs">{rec.checkOut}</span>,
    },
    {
      key: "status",
      header: "Status",
      align: "center",
      render: (rec) => (
        <Badge
          variant={
            rec.status === "Present"
              ? "success"
              : rec.status === "On Event"
                ? "purple"
                : rec.status === "Half Day"
                  ? "warning"
                  : "danger"
          }
        >
          {rec.status}
        </Badge>
      ),
    },
    {
      key: "action",
      header: "Quick Update",
      align: "right",
      render: (rec) => (
        <Button
          variant="secondary"
          size="sm"
          onClick={() => cycleStatus(rec.id)}
        >
          Cycle Status
        </Button>
      ),
    },
  ];

  const presentCount = records.filter(
    (r) => r.status === "Present" || r.status === "On Event"
  ).length;
  const halfDayCount = records.filter((r) => r.status === "Half Day").length;
  const absentCount = records.filter((r) => r.status === "Absent").length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Attendance"
        description="Daily crew check-in tracking across godown prep and live event sites (Dec 08, 2026)."
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Present / On Event"
          value={presentCount}
          subtitle="Full-shift active crew"
          icon={UserCheck}
          tone="emerald"
        />
        <StatCard
          label="Half Day"
          value={halfDayCount}
          subtitle="Partial godown shift"
          icon={Clock}
          tone="amber"
        />
        <StatCard
          label="Absent"
          value={absentCount}
          subtitle="Leave or unscheduled"
          icon={UserX}
          tone="rose"
        />
      </div>

      <SearchFilterBar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search staff or event site..."
        filterValue={statusFilter}
        onFilterChange={setStatusFilter}
        filterOptions={[
          { label: "All", value: "ALL" },
          { label: "Present", value: "Present" },
          { label: "On Event", value: "On Event" },
          { label: "Half Day", value: "Half Day" },
          { label: "Absent", value: "Absent" },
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
