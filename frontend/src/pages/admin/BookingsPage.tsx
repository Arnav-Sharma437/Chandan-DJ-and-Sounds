import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle, CheckCircle2, Pencil, Plus, RefreshCw, Trash2, UserPlus, Users, X } from "lucide-react";
import { apiRequest } from "@/lib/api";
import { formatINR } from "@/lib/format";
import { Badge, Button, DataTable, PageHeader, SearchFilterBar, StatCard, type Column } from "@/components/ui";
import type { DbBookingStatus, DbBookingWithAssignments } from "@/types/booking";
import type { DbEmployee } from "@/types/employee";

interface BookingWithCrew extends Omit<DbBookingWithAssignments, "booking_assignments"> {
  assignments?: Array<{
    id: string;
    booking_id: string;
    employee_id: string;
    assigned_at: string;
    employee: { id: string; full_name: string; phone?: string } | null;
  }>;
}

export function BookingsPage() {
  const [bookings, setBookings] = useState<BookingWithCrew[]>([]);
  const [employees, setEmployees] = useState<DbEmployee[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<BookingWithCrew | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [crewBookingId, setCrewBookingId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [eventTitle, setEventTitle] = useState("");
  const [clientName, setClientName] = useState("");
  const [clientPhone, setClientPhone] = useState("");
  const [venue, setVenue] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [startTime, setStartTime] = useState("18:00");
  const [endTime, setEndTime] = useState("23:30");
  const [packageType, setPackageType] = useState("");
  const [amount, setAmount] = useState("");
  const [requiredCrew, setRequiredCrew] = useState("4");
  const [status, setStatus] = useState<DbBookingStatus>("Crew Pending");
  const [itemsToCarry, setItemsToCarry] = useState("");
  const [notes, setNotes] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [bkRes, empRes] = await Promise.all([
        apiRequest<{ bookings: BookingWithCrew[] }>("/api/admin/bookings"),
        apiRequest<{ employees: DbEmployee[] }>("/api/admin/employees"),
      ]);
      setBookings(bkRes.bookings);
      setEmployees(empRes.employees.filter((e) => e.status === "Active"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Bookings load nahi hui.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setEventTitle("");
    setClientName("");
    setClientPhone("");
    setVenue("");
    setEventDate("");
    setStartTime("18:00");
    setEndTime("23:30");
    setPackageType("");
    setAmount("");
    setRequiredCrew("4");
    setStatus("Crew Pending");
    setItemsToCarry("");
    setNotes("");
    setModalOpen(true);
  };

  const openEdit = (b: BookingWithCrew) => {
    setEditing(b);
    setEventTitle(b.event_title);
    setClientName(b.client_name);
    setClientPhone(b.client_phone);
    setVenue(b.venue);
    setEventDate(b.event_date);
    setStartTime(b.start_time.slice(0, 5));
    setEndTime(b.end_time.slice(0, 5));
    setPackageType(b.package_type);
    setAmount(String(b.amount));
    setRequiredCrew(String(b.required_crew));
    setStatus(b.status);
    setItemsToCarry(b.items_to_carry ?? "");
    setNotes(b.notes ?? "");
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      const payload = {
        event_title: eventTitle.trim(),
        client_name: clientName.trim(),
        client_phone: clientPhone.trim(),
        venue: venue.trim(),
        event_date: eventDate,
        start_time: startTime,
        end_time: endTime,
        package_type: packageType.trim(),
        amount: Number(amount),
        required_crew: Number(requiredCrew),
        status,
        items_to_carry: itemsToCarry.trim() || null,
        notes: notes.trim() || null,
      };
      if (editing) {
        await apiRequest(`/api/admin/bookings/${editing.id}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
        setSuccess("Booking update ho gayi.");
      } else {
        await apiRequest("/api/admin/bookings", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        setSuccess("Nayi booking add ho gayi.");
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save nahi hua.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleAssign = async (booking: BookingWithCrew, emp: DbEmployee) => {
    setBusyId(emp.id);
    setError(null);
    setSuccess(null);
    try {
      await apiRequest(`/api/admin/bookings/${booking.id}/assign`, {
        method: "POST",
        body: JSON.stringify({ employee_id: emp.id }),
      });
      setSuccess(`${emp.full_name} ko assign kar diya.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Assign nahi hua.");
    } finally {
      setBusyId(null);
    }
  };

  const handleRemoveCrew = async (assignmentId: string) => {
    setBusyId(assignmentId);
    setError(null);
    setSuccess(null);
    try {
      await apiRequest(`/api/admin/bookings/assignments/${assignmentId}`, { method: "DELETE" });
      setSuccess("Staff hata diya.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Hatane me dikkat hui.");
    } finally {
      setBusyId(null);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bookings.filter((b) => {
      const matchS = statusFilter === "ALL" || b.status === statusFilter;
      const matchQ =
        !q ||
        b.event_title.toLowerCase().includes(q) ||
        b.client_name.toLowerCase().includes(q) ||
        b.venue.toLowerCase().includes(q);
      return matchS && matchQ;
    });
  }, [bookings, search, statusFilter]);

  const crewBooking = bookings.find((b) => b.id === crewBookingId) ?? null;
  const assignedIds = new Set((crewBooking?.assignments ?? []).map((a) => a.employee_id));
  const availableStaff = employees.filter((e) => !assignedIds.has(e.id));

  const columns: Column<BookingWithCrew>[] = [
    {
      key: "event",
      header: "Event / Jagah",
      render: (b) => (
        <div>
          <p className="font-semibold text-white">{b.event_title}</p>
          <p className="text-xs text-muted-foreground">{b.venue}</p>
          {b.items_to_carry && (
            <p className="text-[11px] text-amber-300 truncate max-w-[240px]">Samaan: {b.items_to_carry}</p>
          )}
        </div>
      ),
    },
    {
      key: "client",
      header: "Client",
      render: (b) => (
        <div>
          <p className="text-sm text-white">{b.client_name}</p>
          <p className="text-xs text-muted-foreground">{b.client_phone}</p>
        </div>
      ),
    },
    {
      key: "date",
      header: "Date / Time",
      render: (b) => (
        <div className="text-xs">
          <p className="font-mono text-white">{b.event_date}</p>
          <p className="text-muted-foreground">{b.start_time.slice(0, 5)} – {b.end_time.slice(0, 5)}</p>
        </div>
      ),
    },
    {
      key: "crew",
      header: "Crew",
      align: "center",
      render: (b) => {
        const list = b.assignments ?? [];
        return (
          <div className="flex flex-col items-center gap-1">
            <Badge variant={list.length >= b.required_crew ? "success" : "warning"}>
              {list.length} / {b.required_crew}
            </Badge>
            {list.length > 0 && (
              <p className="max-w-[140px] truncate text-[11px] text-muted-foreground">
                {list.map((a) => a.employee?.full_name?.split(" ")[0] ?? "Staff").join(", ")}
              </p>
            )}
          </div>
        );
      },
    },
    {
      key: "amount",
      header: "Rate",
      align: "right",
      render: (b) => <span className="font-semibold text-white">{formatINR(Number(b.amount))}</span>,
    },
    {
      key: "status",
      header: "Status",
      align: "center",
      render: (b) => (
        <Badge variant={b.status === "Confirmed" || b.status === "Completed" ? "success" : b.status === "Cancelled" ? "danger" : "warning"}>
          {b.status}
        </Badge>
      ),
    },
    {
      key: "actions",
      header: "Action",
      align: "right",
      render: (b) => (
        <div className="flex items-center justify-end gap-1.5">
          <Button variant="secondary" size="sm" onClick={() => setCrewBookingId(b.id)}>
            <Users className="h-3.5 w-3.5 text-amber-400" /> Crew
          </Button>
          <Button variant="secondary" size="sm" onClick={() => openEdit(b)}>
            <Pencil className="h-3.5 w-3.5" /> Edit
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Bookings & Crew"
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={() => void load()} disabled={loading}>
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Refresh
            </Button>
            <Button size="sm" onClick={openCreate}>
              <Plus className="h-4 w-4" /> Nayi Booking
            </Button>
          </>
        }
      />

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-sm text-rose-300">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> <span>{error}</span>
        </div>
      )}
      {success && (
        <div className="flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-sm text-emerald-300">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> <span>{success}</span>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard label="Total Bookings" value={bookings.length} icon={Plus} tone="purple" />
        <StatCard label="Crew Baki" value={bookings.filter((b) => b.status === "Crew Pending").length} icon={Users} tone="amber" />
        <StatCard label="Total Rate" value={formatINR(bookings.filter((b) => b.status !== "Cancelled").reduce((s, b) => s + Number(b.amount), 0))} icon={CheckCircle2} tone="emerald" />
      </div>

      <SearchFilterBar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Event, client ya jagah search karo..."
        filterValue={statusFilter}
        onFilterChange={setStatusFilter}
        filterOptions={[
          { label: "Sab", value: "ALL" },
          { label: "Crew Pending", value: "Crew Pending" },
          { label: "Confirmed", value: "Confirmed" },
          { label: "In Progress", value: "In Progress" },
          { label: "Completed", value: "Completed" },
          { label: "Cancelled", value: "Cancelled" },
        ]}
      />

      <DataTable columns={columns} data={filtered} keyExtractor={(b) => b.id} emptyMessage="Abhi koi booking nahi hai." />

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-amber-500/40 bg-surface p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h2 className="text-lg font-bold text-white">{editing ? "Booking Edit Karo" : "Nayi Booking"}</h2>
              <button type="button" onClick={() => setModalOpen(false)} className="text-muted-foreground"><X className="h-5 w-5" /></button>
            </div>
            <form onSubmit={handleSubmit} className="grid gap-3.5 sm:grid-cols-2">
              <div className="space-y-1 sm:col-span-2">
                <label className="text-xs text-muted-foreground">Event ka naam *</label>
                <input required value={eventTitle} onChange={(e) => setEventTitle(e.target.value)} className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-white" />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <label className="text-xs text-muted-foreground">Kya samaan le jana hai (Staff ko dikhega)</label>
                <textarea rows={2} value={itemsToCarry} onChange={(e) => setItemsToCarry(e.target.value)} placeholder="4 JBL Tops, 2 Bass, Truss, Generator..." className="w-full rounded-lg border border-border bg-surface-elevated px-3 py-2 text-sm text-white" />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">Client ka naam *</label>
                <input required value={clientName} onChange={(e) => setClientName(e.target.value)} className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-white" />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">Client Phone *</label>
                <input required value={clientPhone} onChange={(e) => setClientPhone(e.target.value)} className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-white" />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <label className="text-xs text-muted-foreground">Jagah / Address *</label>
                <input required value={venue} onChange={(e) => setVenue(e.target.value)} className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-white" />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">Event Date *</label>
                <input type="date" required value={eventDate} onChange={(e) => setEventDate(e.target.value)} className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-white" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-xs text-muted-foreground">Start *</label>
                  <input type="time" required value={startTime} onChange={(e) => setStartTime(e.target.value)} className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-2 text-sm text-white" />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-muted-foreground">End *</label>
                  <input type="time" required value={endTime} onChange={(e) => setEndTime(e.target.value)} className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-2 text-sm text-white" />
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">Package *</label>
                <input required value={packageType} onChange={(e) => setPackageType(e.target.value)} className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-white" />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">Rate (₹) *</label>
                <input type="number" required value={amount} onChange={(e) => setAmount(e.target.value)} className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-white" />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">Kitne Bande Chahiye *</label>
                <input type="number" required min="1" value={requiredCrew} onChange={(e) => setRequiredCrew(e.target.value)} className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-white" />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">Status *</label>
                <select value={status} onChange={(e) => setStatus(e.target.value as DbBookingStatus)} className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-white">
                  <option value="Crew Pending">Crew Pending</option>
                  <option value="Confirmed">Confirmed</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Completed">Completed</option>
                  <option value="Cancelled">Cancelled</option>
                </select>
              </div>
              <div className="space-y-1 sm:col-span-2">
                <label className="text-xs text-muted-foreground">Admin Note</label>
                <input value={notes} onChange={(e) => setNotes(e.target.value)} className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-white" />
              </div>
              <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
                <Button type="button" variant="secondary" size="sm" onClick={() => setModalOpen(false)}>Band Karo</Button>
                <Button type="submit" size="sm" disabled={submitting}>{submitting ? "Save ho raha..." : "Save Karo"}</Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {crewBooking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-amber-500/40 bg-surface p-5 space-y-5">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div>
                <h2 className="text-lg font-bold text-white">{crewBooking.event_title}</h2>
                <p className="text-xs text-muted-foreground">{crewBooking.event_date} &bull; {crewBooking.venue}</p>
              </div>
              <button type="button" onClick={() => setCrewBookingId(null)} className="text-muted-foreground"><X className="h-5 w-5" /></button>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase text-amber-300">
                Lagaye Hue Bande ({(crewBooking.assignments ?? []).length} / {crewBooking.required_crew})
              </p>
              {(crewBooking.assignments ?? []).length === 0 ? (
                <p className="text-xs text-muted-foreground">Abhi koi staff assign nahi hai.</p>
              ) : (
                (crewBooking.assignments ?? []).map((a) => (
                  <div key={a.id} className="flex items-center justify-between rounded-xl border border-border bg-surface-elevated p-3">
                    <p className="text-sm font-semibold text-white">{a.employee?.full_name ?? "Staff"}</p>
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={busyId === a.id}
                      onClick={() => void handleRemoveCrew(a.id)}
                      className="text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Hatao
                    </Button>
                  </div>
                ))
              )}
            </div>

            <div className="space-y-2 border-t border-border pt-4">
              <p className="text-xs font-semibold uppercase text-muted-foreground">
                Staff Lagao ({availableStaff.length})
              </p>
              {availableStaff.length === 0 ? (
                <p className="text-xs text-muted-foreground">Koi aur active staff baki nahi hai.</p>
              ) : (
                <div className="grid gap-2 sm:grid-cols-2">
                  {availableStaff.map((emp) => (
                    <button
                      key={emp.id}
                      type="button"
                      disabled={busyId === emp.id}
                      onClick={() => void handleAssign(crewBooking, emp)}
                      className="flex items-center justify-between rounded-xl border border-border bg-surface-elevated p-3 text-left hover:border-amber-400 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-white">{emp.full_name}</p>
                        <p className="text-xs text-muted-foreground">{emp.phone}</p>
                      </div>
                      <Badge variant="purple"><UserPlus className="h-3 w-3" /> Lagao</Badge>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex justify-end">
              <Button variant="secondary" size="sm" onClick={() => setCrewBookingId(null)}>Done</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
