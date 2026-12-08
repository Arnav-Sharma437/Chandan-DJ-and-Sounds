"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { CalendarClock, CheckCircle2, IndianRupee, Plus } from "lucide-react";
import {
  Badge,
  Button,
  DataTable,
  PageHeader,
  SearchFilterBar,
  StatCard,
  type Column,
} from "@/components/ui";
import { BOOKINGS, formatINR } from "@/data/mockData";
import type { Booking } from "@/types";

export default function BookingsPage() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const filtered = useMemo(() => {
    return BOOKINGS.filter((b) => {
      const matchesSearch =
        b.eventTitle.toLowerCase().includes(search.toLowerCase()) ||
        b.clientName.toLowerCase().includes(search.toLowerCase()) ||
        b.venue.toLowerCase().includes(search.toLowerCase());
      const matchesStatus =
        statusFilter === "ALL" || b.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [search, statusFilter]);

  const columns: Column<Booking>[] = [
    {
      key: "event",
      header: "Event & Venue",
      render: (b) => (
        <div>
          <p className="font-semibold text-foreground">{b.eventTitle}</p>
          <p className="text-xs text-muted-foreground">{b.venue}</p>
        </div>
      ),
    },
    {
      key: "client",
      header: "Client",
      render: (b) => (
        <div>
          <p className="text-sm font-medium text-foreground">{b.clientName}</p>
          <p className="text-xs text-muted-foreground">{b.clientPhone}</p>
        </div>
      ),
    },
    {
      key: "date",
      header: "Date & Slot",
      render: (b) => (
        <div>
          <p className="font-mono text-xs text-foreground">{b.eventDate}</p>
          <p className="text-xs text-muted-foreground">{b.timeSlot}</p>
        </div>
      ),
    },
    {
      key: "crew",
      header: "Crew",
      align: "center",
      render: (b) => (
        <Badge
          variant={
            b.assignedCrewIds.length >= b.requiredCrew ? "success" : "warning"
          }
        >
          {b.assignedCrewIds.length} / {b.requiredCrew}
        </Badge>
      ),
    },
    {
      key: "amount",
      header: "Booking Value",
      align: "right",
      render: (b) => (
        <span className="font-semibold text-foreground">
          {formatINR(b.amount)}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      align: "center",
      render: (b) => (
        <Badge
          variant={
            b.status === "Confirmed"
              ? "purple"
              : b.status === "Completed"
                ? "success"
                : "warning"
          }
        >
          {b.status}
        </Badge>
      ),
    },
  ];

  const totalRevenue = BOOKINGS.reduce((sum, b) => sum + b.amount, 0);
  const crewPendingCount = BOOKINGS.filter(
    (b) => b.status === "Crew Pending"
  ).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Bookings"
        description="Track wedding sangeets, baraat roadshows, corporate galas, and sound rig packages."
        actions={
          <>
            <Link href="/assign-bookings">
              <Button variant="secondary" size="sm">
                Assign Crew
              </Button>
            </Link>
            <Button size="sm">
              <Plus className="h-4 w-4" />
              New Booking
            </Button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Total Bookings"
          value={BOOKINGS.length}
          subtitle="December 2026 schedule"
          icon={CalendarClock}
          tone="purple"
        />
        <StatCard
          label="Crew Pending"
          value={crewPendingCount}
          subtitle="Need staff assignment"
          icon={CheckCircle2}
          tone="amber"
        />
        <StatCard
          label="Booked Value"
          value={formatINR(totalRevenue)}
          subtitle="Gross package total"
          icon={IndianRupee}
          tone="emerald"
        />
      </div>

      <SearchFilterBar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search event, client, or venue..."
        filterValue={statusFilter}
        onFilterChange={setStatusFilter}
        filterOptions={[
          { label: "All", value: "ALL" },
          { label: "Confirmed", value: "Confirmed" },
          { label: "Crew Pending", value: "Crew Pending" },
          { label: "Completed", value: "Completed" },
        ]}
      />

      <DataTable
        columns={columns}
        data={filtered}
        keyExtractor={(b) => b.id}
      />
    </div>
  );
}
