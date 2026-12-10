"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  Eye,
  IndianRupee,
  Pencil,
  Plus,
  RefreshCw,
} from "lucide-react";
import {
  Badge,
  Button,
  DataTable,
  PageHeader,
  SearchFilterBar,
  StatCard,
  type Column,
} from "@/components/ui";
import { BookingFormModal } from "@/components/bookings/BookingFormModal";
import { BookingDetailModal } from "@/components/bookings/BookingDetailModal";
import { createClient } from "@/lib/supabase/client";
import { createBookingNotifications } from "@/lib/supabase/bookings";
import { formatINR } from "@/data/mockData";
import type {
  BookingFormValues,
  DbBookingStatus,
  DbBookingWithAssignments,
} from "@/types/booking";

export default function BookingsPage() {
  const [bookings, setBookings] = useState<DbBookingWithAssignments[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [formModalOpen, setFormModalOpen] = useState(false);
  const [formMode, setFormMode] = useState<"create" | "edit">("create");
  const [editingBooking, setEditingBooking] =
    useState<DbBookingWithAssignments | null>(null);
  const [viewingBooking, setViewingBooking] =
    useState<DbBookingWithAssignments | null>(null);

  const loadBookings = useCallback(async () => {
    const supabase = createClient();
    const { data, error: fetchError } = await supabase
      .from("bookings")
      .select(
        "*, booking_assignments(id, booking_id, employee_id, assigned_by, assigned_at, employee:employees(id, profile_id, employee_code, full_name, phone, status))"
      )
      .order("event_date", { ascending: false })
      .order("start_time", { ascending: true });

    if (fetchError) {
      throw new Error(fetchError.message);
    }

    return (data ?? []) as DbBookingWithAssignments[];
  }, []);

  const refreshBookings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const rows = await loadBookings();
      setBookings(rows);
      setViewingBooking((curr) =>
        curr ? rows.find((r) => r.id === curr.id) ?? null : null
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load bookings."
      );
    } finally {
      setLoading(false);
    }
  }, [loadBookings]);

  useEffect(() => {
    let cancelled = false;
    loadBookings()
      .then((rows) => {
        if (!cancelled) {
          setBookings(rows);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load bookings."
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [loadBookings]);

  const showSuccess = (msg: string) => {
    setSuccessMessage(msg);
    setTimeout(() => {
      setSuccessMessage((curr) => (curr === msg ? null : curr));
    }, 4000);
  };

  const handleFormSubmit = async (values: BookingFormValues) => {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      throw new Error("Admin session expired. Please sign in again.");
    }

    const payload = {
      booking_code: values.booking_code.trim(),
      event_title: values.event_title.trim(),
      client_name: values.client_name.trim(),
      client_phone: values.client_phone.trim(),
      venue: values.venue.trim(),
      event_date: values.event_date,
      start_time: values.start_time,
      end_time: values.end_time,
      package_type: values.package_type.trim(),
      amount: Number(values.amount),
      required_crew: Number(values.required_crew),
      status: values.status,
      notes: values.notes.trim() || null,
    };

    if (formMode === "create") {
      const { error: insertError } = await supabase.from("bookings").insert({
        ...payload,
        created_by: user.id,
      });

      if (insertError) {
        if (insertError.code === "23505") {
          throw new Error(
            `Booking code "${payload.booking_code}" already exists.`
          );
        }
        throw new Error(insertError.message);
      }

      setFormModalOpen(false);
      await refreshBookings();
      showSuccess(`Created booking ${payload.booking_code}.`);
      return;
    }

    if (!editingBooking) {
      throw new Error("No booking selected for editing.");
    }

    const { error: updateError } = await supabase
      .from("bookings")
      .update(payload)
      .eq("id", editingBooking.id);

    if (updateError) {
      if (updateError.code === "23505") {
        throw new Error(
          `Booking code "${payload.booking_code}" is already in use.`
        );
      }
      throw new Error(updateError.message);
    }

    await createBookingNotifications({
      recipientProfileIds: editingBooking.booking_assignments.map(
        (a) => a.employee?.profile_id
      ),
      title: `Booking Updated (${payload.booking_code})`,
      message: `${payload.venue} on ${payload.event_date} (${payload.start_time}–${payload.end_time}) — Status: ${payload.status}.`,
      type: "booking_update",
      bookingId: editingBooking.id,
    });

    setFormModalOpen(false);
    setEditingBooking(null);
    await refreshBookings();
    showSuccess(`Updated booking ${payload.booking_code}.`);
  };

  const handleStatusChange = async (
    booking: DbBookingWithAssignments,
    nextStatus: DbBookingStatus
  ) => {
    setError(null);
    try {
      const supabase = createClient();
      const { error: updateError } = await supabase
        .from("bookings")
        .update({ status: nextStatus })
        .eq("id", booking.id);

      if (updateError) {
        throw new Error(updateError.message);
      }

      await createBookingNotifications({
        recipientProfileIds: booking.booking_assignments.map(
          (a) => a.employee?.profile_id
        ),
        title: `Booking Status Updated (${booking.booking_code})`,
        message: `Event on ${booking.event_date} at ${booking.venue} is now ${nextStatus}.`,
        type: "booking_update",
        bookingId: booking.id,
      });

      await refreshBookings();
      showSuccess(`${booking.booking_code} status updated to ${nextStatus}.`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update booking status."
      );
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bookings.filter((b) => {
      const matchesSearch =
        !q ||
        b.booking_code.toLowerCase().includes(q) ||
        b.event_title.toLowerCase().includes(q) ||
        b.client_name.toLowerCase().includes(q) ||
        b.client_phone.toLowerCase().includes(q) ||
        b.venue.toLowerCase().includes(q) ||
        b.package_type.toLowerCase().includes(q);
      const matchesStatus =
        statusFilter === "ALL" || b.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [bookings, search, statusFilter]);

  const totalRevenue = bookings
    .filter((b) => b.status !== "Cancelled")
    .reduce((sum, b) => sum + Number(b.amount), 0);
  const crewPendingCount = bookings.filter(
    (b) => b.status === "Crew Pending"
  ).length;

  const columns: Column<DbBookingWithAssignments>[] = [
    {
      key: "event",
      header: "Event & Venue",
      render: (b) => (
        <div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs text-violet-700">
              {b.booking_code}
            </span>
            <p className="font-semibold text-foreground">{b.event_title}</p>
          </div>
          <p className="text-xs text-muted-foreground">{b.venue}</p>
        </div>
      ),
    },
    {
      key: "client",
      header: "Client",
      render: (b) => (
        <div>
          <p className="text-sm font-medium text-foreground">{b.client_name}</p>
          <p className="text-xs text-muted-foreground">{b.client_phone}</p>
        </div>
      ),
    },
    {
      key: "date",
      header: "Date & Time",
      render: (b) => (
        <div>
          <p className="font-mono text-xs text-foreground">{b.event_date}</p>
          <p className="text-xs text-muted-foreground">
            {b.start_time.slice(0, 5)} – {b.end_time.slice(0, 5)}
          </p>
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
            b.booking_assignments.length >= b.required_crew
              ? "success"
              : "warning"
          }
        >
          {b.booking_assignments.length} / {b.required_crew}
        </Badge>
      ),
    },
    {
      key: "amount",
      header: "Amount",
      align: "right",
      render: (b) => (
        <span className="font-semibold text-foreground">
          {formatINR(Number(b.amount))}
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
            b.status === "Confirmed" || b.status === "Completed"
              ? "success"
              : b.status === "Cancelled"
                ? "danger"
                : b.status === "In Progress"
                  ? "info"
                  : "warning"
          }
        >
          {b.status}
        </Badge>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (b) => (
        <div className="inline-flex items-center gap-1.5">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setViewingBooking(b)}
          >
            <Eye className="h-3.5 w-3.5" />
            Details
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setFormMode("edit");
              setEditingBooking(b);
              setFormModalOpen(true);
            }}
          >
            <Pencil className="h-3.5 w-3.5" />
            Edit
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Bookings"
        description="Manage client bookings, event schedules, packages, amounts, and booking statuses."
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void refreshBookings()}
              disabled={loading}
            >
              <RefreshCw
                className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
              />
              Refresh
            </Button>
            <Link href="/assign-bookings">
              <Button variant="secondary" size="sm">
                Assign Crew
              </Button>
            </Link>
            <Button
              size="sm"
              onClick={() => {
                setFormMode("create");
                setEditingBooking(null);
                setFormModalOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              New Booking
            </Button>
          </>
        }
      />

      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-sm text-rose-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      {successMessage && (
        <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-sm text-emerald-800">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
          <span>{successMessage}</span>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Total Bookings"
          value={bookings.length}
          subtitle="All scheduled events"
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
          subtitle="Excluding cancelled"
          icon={IndianRupee}
          tone="emerald"
        />
      </div>

      <SearchFilterBar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search code, event, client, phone, or venue..."
        filterValue={statusFilter}
        onFilterChange={setStatusFilter}
        filterOptions={[
          { label: "All", value: "ALL" },
          { label: "Crew Pending", value: "Crew Pending" },
          { label: "Confirmed", value: "Confirmed" },
          { label: "In Progress", value: "In Progress" },
          { label: "Completed", value: "Completed" },
          { label: "Cancelled", value: "Cancelled" },
        ]}
      />

      {loading ? (
        <div className="flex items-center justify-center rounded-xl border border-border bg-surface/95 py-16 text-sm text-muted-foreground">
          Loading bookings from Supabase...
        </div>
      ) : (
        <DataTable
          columns={columns}
          data={filtered}
          keyExtractor={(b) => b.id}
          emptyMessage={
            bookings.length === 0
              ? "No bookings found in Supabase yet. Click 'New Booking' to create one."
              : "No bookings match your search or status filter."
          }
        />
      )}

      {formModalOpen && (
        <BookingFormModal
          key={`${formMode}-${editingBooking?.id ?? "new"}`}
          open={formModalOpen}
          mode={formMode}
          initialBooking={editingBooking}
          onClose={() => {
            setFormModalOpen(false);
            setEditingBooking(null);
          }}
          onSubmit={handleFormSubmit}
        />
      )}

      <BookingDetailModal
        booking={viewingBooking}
        onClose={() => setViewingBooking(null)}
        onEdit={(b) => {
          setViewingBooking(null);
          setFormMode("edit");
          setEditingBooking(b);
          setFormModalOpen(true);
        }}
        onStatusChange={handleStatusChange}
      />
    </div>
  );
}
