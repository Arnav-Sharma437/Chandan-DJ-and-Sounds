"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  RefreshCw,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  PageHeader,
  SearchFilterBar,
} from "@/components/ui";
import { createClient } from "@/lib/supabase/client";
import { createBookingNotifications } from "@/lib/supabase/bookings";
import type { DbBookingWithAssignments } from "@/types/booking";
import { cn } from "@/lib/cn";

interface ActiveEmployeeOption {
  id: string;
  profile_id: string | null;
  employee_code: string;
  full_name: string;
  phone: string;
  status: "Active" | "Inactive";
}

export default function AssignBookingsPage() {
  const [bookings, setBookings] = useState<DbBookingWithAssignments[]>([]);
  const [employees, setEmployees] = useState<ActiveEmployeeOption[]>([]);
  const [selectedBookingId, setSelectedBookingId] = useState<string>("");
  const [bookingSearch, setBookingSearch] = useState("");

  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    const supabase = createClient();
    const [bkRes, empRes] = await Promise.all([
      supabase
        .from("bookings")
        .select(
          "*, booking_assignments(id, booking_id, employee_id, assigned_by, assigned_at, employee:employees(id, profile_id, employee_code, full_name, phone, status))"
        )
        .neq("status", "Cancelled")
        .order("event_date", { ascending: true }),
      supabase
        .from("employees")
        .select("id, profile_id, employee_code, full_name, phone, status")
        .eq("status", "Active")
        .order("full_name", { ascending: true }),
    ]);

    if (bkRes.error) throw new Error(bkRes.error.message);
    if (empRes.error) throw new Error(empRes.error.message);

    return {
      bookings: (bkRes.data ?? []) as DbBookingWithAssignments[],
      employees: (empRes.data ?? []) as ActiveEmployeeOption[],
    };
  }, []);

  const refreshData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await loadData();
      setBookings(result.bookings);
      setEmployees(result.employees);
      setSelectedBookingId((curr) =>
        curr && result.bookings.some((b) => b.id === curr)
          ? curr
          : result.bookings[0]?.id ?? ""
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to load bookings and employees."
      );
    } finally {
      setLoading(false);
    }
  }, [loadData]);

  useEffect(() => {
    let cancelled = false;
    loadData()
      .then((result) => {
        if (!cancelled) {
          setBookings(result.bookings);
          setEmployees(result.employees);
          setSelectedBookingId(result.bookings[0]?.id ?? "");
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Failed to load bookings and employees."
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
  }, [loadData]);

  const showSuccess = (msg: string) => {
    setSuccessMessage(msg);
    setTimeout(() => {
      setSuccessMessage((curr) => (curr === msg ? null : curr));
    }, 4000);
  };

  const filteredBookings = useMemo(() => {
    const q = bookingSearch.trim().toLowerCase();
    return bookings.filter(
      (b) =>
        !q ||
        b.booking_code.toLowerCase().includes(q) ||
        b.event_title.toLowerCase().includes(q) ||
        b.venue.toLowerCase().includes(q)
    );
  }, [bookings, bookingSearch]);

  const selectedBooking =
    bookings.find((b) => b.id === selectedBookingId) ?? filteredBookings[0];

  const syncBookingCrewStatus = async (
    booking: DbBookingWithAssignments,
    nextCrewCount: number
  ) => {
    if (booking.status !== "Crew Pending" && booking.status !== "Confirmed") {
      return;
    }
    const targetStatus =
      nextCrewCount >= booking.required_crew ? "Confirmed" : "Crew Pending";
    if (targetStatus === booking.status) return;

    const supabase = createClient();
    await supabase
      .from("bookings")
      .update({ status: targetStatus })
      .eq("id", booking.id);
  };

  const handleAssignEmployee = async (emp: ActiveEmployeeOption) => {
    if (!selectedBooking) return;

    const alreadyAssigned = selectedBooking.booking_assignments.some(
      (a) => a.employee_id === emp.id
    );
    if (alreadyAssigned) {
      setError(`${emp.full_name} is already assigned to this booking.`);
      return;
    }

    setBusyId(emp.id);
    setError(null);

    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        throw new Error("Admin session expired. Please sign in again.");
      }

      const { error: insertError } = await supabase
        .from("booking_assignments")
        .insert({
          booking_id: selectedBooking.id,
          employee_id: emp.id,
          assigned_by: user.id,
        });

      if (insertError) {
        if (insertError.code === "23505") {
          throw new Error(
            `${emp.full_name} is already assigned to this booking.`
          );
        }
        throw new Error(insertError.message);
      }

      await syncBookingCrewStatus(
        selectedBooking,
        selectedBooking.booking_assignments.length + 1
      );

      await createBookingNotifications({
        recipientProfileIds: [emp.profile_id],
        title: `New Booking Assigned (${selectedBooking.booking_code})`,
        message: `You have been assigned to ${selectedBooking.venue} on ${selectedBooking.event_date} (${selectedBooking.start_time.slice(0, 5)}–${selectedBooking.end_time.slice(0, 5)}).`,
        type: "booking_assignment",
        bookingId: selectedBooking.id,
      });

      await refreshData();
      showSuccess(
        `Assigned ${emp.full_name} to ${selectedBooking.booking_code}.`
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to assign employee."
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleRemoveAssignment = async (assignmentId: string) => {
    if (!selectedBooking) return;
    const target = selectedBooking.booking_assignments.find(
      (a) => a.id === assignmentId
    );
    if (!target) return;

    setBusyId(assignmentId);
    setError(null);

    try {
      const supabase = createClient();
      const { error: deleteError } = await supabase
        .from("booking_assignments")
        .delete()
        .eq("id", assignmentId);

      if (deleteError) {
        throw new Error(deleteError.message);
      }

      await syncBookingCrewStatus(
        selectedBooking,
        Math.max(0, selectedBooking.booking_assignments.length - 1)
      );

      await createBookingNotifications({
        recipientProfileIds: [target.employee?.profile_id],
        title: `Booking Assignment Updated (${selectedBooking.booking_code})`,
        message: `Your assignment for ${selectedBooking.venue} on ${selectedBooking.event_date} has been removed.`,
        type: "booking_assignment",
        bookingId: selectedBooking.id,
      });

      setConfirmRemoveId(null);
      await refreshData();
      showSuccess(
        `Removed ${target.employee?.full_name ?? "employee"} from ${selectedBooking.booking_code}.`
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to remove assignment."
      );
    } finally {
      setBusyId(null);
    }
  };

  const assignedEmployeeIds = new Set(
    selectedBooking?.booking_assignments.map((a) => a.employee_id) ?? []
  );

  const availableActiveEmployees = employees.filter(
    (emp) => !assignedEmployeeIds.has(emp.id)
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Assign Bookings"
        description="Assign active crew members to bookings, review assignment history, and manage crew changes."
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void refreshData()}
              disabled={loading}
            >
              <RefreshCw
                className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
              />
              Refresh
            </Button>
            <Link href="/bookings">
              <Button variant="secondary" size="sm">
                View All Bookings
              </Button>
            </Link>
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

      <SearchFilterBar
        search={bookingSearch}
        onSearchChange={setBookingSearch}
        searchPlaceholder="Filter bookings by code, event, or venue..."
      />

      {loading ? (
        <div className="flex items-center justify-center rounded-xl border border-border bg-surface/95 py-16 text-sm text-muted-foreground">
          Loading bookings and active employees from Supabase...
        </div>
      ) : bookings.length === 0 ? (
        <Card className="p-12 text-center">
          <p className="text-sm text-muted-foreground">
            No active bookings available for assignment. Create a booking first.
          </p>
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-5">
          {/* Booking Selector */}
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ClipboardCheck className="h-4 w-4 text-violet-400" />
                Bookings ({filteredBookings.length})
              </CardTitle>
              <CardDescription>
                Select a booking to manage crew assignments
              </CardDescription>
            </CardHeader>
            <CardContent className="max-h-[560px] space-y-2.5 overflow-y-auto">
              {filteredBookings.map((b) => {
                const active = b.id === selectedBooking?.id;
                const assignedCount = b.booking_assignments.length;
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => {
                      setSelectedBookingId(b.id);
                      setConfirmRemoveId(null);
                    }}
                    className={cn(
                      "w-full rounded-xl border p-3.5 text-left transition-all cursor-pointer",
                      active
                        ? "border-brand bg-brand/15 ring-1 ring-brand/40"
                        : "border-border bg-surface-elevated/60 hover:border-brand/40 hover:bg-muted/50"
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-mono text-[11px] text-violet-700">
                          {b.booking_code}
                        </p>
                        <p className="truncate text-sm font-semibold text-foreground">
                          {b.event_title}
                        </p>
                      </div>
                      <Badge
                        variant={
                          assignedCount >= b.required_crew
                            ? "success"
                            : "warning"
                        }
                      >
                        {assignedCount}/{b.required_crew}
                      </Badge>
                    </div>
                    <p className="mt-1 truncate text-xs text-muted-foreground">
                      {b.event_date} · {b.venue}
                    </p>
                  </button>
                );
              })}
            </CardContent>
          </Card>

          {/* Assigned Crew + Available Active Crew */}
          <Card className="lg:col-span-3">
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Users className="h-4 w-4 text-violet-400" />
                    {selectedBooking?.event_title ?? "Select Booking"}
                  </CardTitle>
                  <CardDescription>
                    {selectedBooking
                      ? `${selectedBooking.booking_code} · ${selectedBooking.event_date} (${selectedBooking.start_time.slice(0, 5)}–${selectedBooking.end_time.slice(0, 5)}) · Required: ${selectedBooking.required_crew}`
                      : "Choose a booking on the left"}
                  </CardDescription>
                </div>
                {selectedBooking && (
                  <Badge
                    variant={
                      selectedBooking.status === "Confirmed" ||
                      selectedBooking.status === "Completed"
                        ? "success"
                        : "warning"
                    }
                  >
                    {selectedBooking.status}
                  </Badge>
                )}
              </div>
            </CardHeader>

            {selectedBooking && (
              <CardContent className="space-y-6">
                {/* Currently Assigned Crew & Assignment History */}
                <div className="space-y-2.5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Assigned Crew ({selectedBooking.booking_assignments.length})
                  </p>

                  {selectedBooking.booking_assignments.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-border px-4 py-6 text-center text-xs text-muted-foreground">
                      No employees assigned yet. Select active staff below to assign.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {selectedBooking.booking_assignments.map((a) => {
                        const confirming = confirmRemoveId === a.id;
                        return (
                          <div
                            key={a.id}
                            className="flex flex-col justify-between gap-3 rounded-xl border border-border bg-surface-elevated/70 p-3.5 sm:flex-row sm:items-center"
                          >
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-foreground">
                                {a.employee?.full_name ?? "Unknown"}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {a.employee?.employee_code ?? "—"} · Assigned{" "}
                                {new Date(a.assigned_at).toLocaleString("en-IN")}
                              </p>
                            </div>

                            {confirming ? (
                              <div className="flex items-center gap-2">
                                <span className="text-xs text-rose-700">
                                  Remove?
                                </span>
                                <Button
                                  variant="danger"
                                  size="sm"
                                  disabled={busyId === a.id}
                                  onClick={() =>
                                    void handleRemoveAssignment(a.id)
                                  }
                                >
                                  Confirm
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  disabled={busyId === a.id}
                                  onClick={() => setConfirmRemoveId(null)}
                                >
                                  Cancel
                                </Button>
                              </div>
                            ) : (
                              <Button
                                variant="ghost"
                                size="sm"
                                disabled={busyId === a.id}
                                onClick={() => setConfirmRemoveId(a.id)}
                                className="text-rose-700 hover:bg-rose-500/10 hover:text-rose-800"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                Remove
                              </Button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Available Active Employees */}
                <div className="space-y-2.5 border-t border-border pt-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Available Active Staff ({availableActiveEmployees.length})
                  </p>

                  {availableActiveEmployees.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-border px-4 py-5 text-center text-xs text-muted-foreground">
                      All active employees are already assigned to this booking.
                    </p>
                  ) : (
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      {availableActiveEmployees.map((emp) => (
                        <button
                          key={emp.id}
                          type="button"
                          disabled={busyId === emp.id}
                          onClick={() => void handleAssignEmployee(emp)}
                          className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface-elevated/60 p-3 text-left transition-all hover:border-brand/50 hover:bg-brand/10 disabled:opacity-50 cursor-pointer"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-foreground">
                              {emp.full_name}
                            </p>
                            <p className="truncate text-xs text-muted-foreground">
                              {emp.employee_code} · {emp.phone}
                            </p>
                          </div>
                          <span className="inline-flex h-7 shrink-0 items-center gap-1 rounded-lg bg-brand/20 px-2.5 text-xs font-medium text-violet-800">
                            <UserPlus className="h-3.5 w-3.5" />
                            Assign
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </CardContent>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
