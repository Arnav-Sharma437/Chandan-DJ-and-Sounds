import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle, CheckCircle2, Pencil, Plus, RefreshCw, X } from "lucide-react";
import { apiRequest } from "@/lib/api";
import { formatINR } from "@/lib/format";
import { Badge, Button, DataTable, PageHeader, SearchFilterBar, StatCard, type Column } from "@/components/ui";
import type { DbBookingStatus, DbBookingWithAssignments } from "@/types/booking";

export function BookingsPage() {
  const [bookings, setBookings] = useState<DbBookingWithAssignments[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<DbBookingWithAssignments | null>(null);
  const [submitting, setSubmitting] = useState(false);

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
      const res = await apiRequest<{ bookings: DbBookingWithAssignments[] }>("/api/admin/bookings");
      setBookings(res.bookings);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load bookings.");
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

  const openEdit = (b: DbBookingWithAssignments) => {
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
        setSuccess("Booking updated.");
      } else {
        await apiRequest("/api/admin/bookings", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        setSuccess("Booking created.");
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save booking.");
    } finally {
      setSubmitting(false);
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

  const columns: Column<DbBookingWithAssignments>[] = [
    {
      key: "event",
      header: "Event & Venue",
      render: (b) => (
        <div>
          <p className="font-semibold text-white">{b.event_title}</p>
          <p className="text-xs text-muted-foreground">{b.venue}</p>
          {b.items_to_carry && (
            <p className="text-[11px] text-amber-300 truncate max-w-[240px]">Carry: {b.items_to_carry}</p>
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
      header: "Schedule",
      render: (b) => (
        <div className="text-xs">
          <p className="font-mono text-white">{b.event_date}</p>
          <p className="text-muted-foreground">{b.start_time.slice(0, 5)} – {b.end_time.slice(0, 5)}</p>
        </div>
      ),
    },
    {
      key: "amount",
      header: "Amount",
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
      header: "Actions",
      align: "right",
      render: (b) => (
        <Button variant="secondary" size="sm" onClick={() => openEdit(b)}>
          <Pencil className="h-3.5 w-3.5" /> Edit
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Bookings"
        description="Manage event bookings, custom requirements / items to carry, amounts, and status."
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={() => void load()} disabled={loading}>
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Refresh
            </Button>
            <Button size="sm" onClick={openCreate}>
              <Plus className="h-4 w-4" /> New Booking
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

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Total Bookings" value={bookings.length} icon={Plus} tone="purple" />
        <StatCard label="Crew Pending" value={bookings.filter((b) => b.status === "Crew Pending").length} icon={AlertCircle} tone="amber" />
        <StatCard label="Gross Value" value={formatINR(bookings.filter((b) => b.status !== "Cancelled").reduce((s, b) => s + Number(b.amount), 0))} icon={CheckCircle2} tone="emerald" />
      </div>

      <SearchFilterBar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search event, client, or venue..."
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

      <DataTable columns={columns} data={filtered} keyExtractor={(b) => b.id} emptyMessage="No bookings found." />

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-amber-500/40 bg-surface p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h2 className="text-lg font-bold text-white">{editing ? "Edit Booking" : "Create Booking"}</h2>
              <button type="button" onClick={() => setModalOpen(false)} className="text-muted-foreground"><X className="h-5 w-5" /></button>
            </div>
            <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <label className="text-xs text-muted-foreground">Event / Booking Name *</label>
                <input required value={eventTitle} onChange={(e) => setEventTitle(e.target.value)} className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-white" />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <label className="text-xs text-muted-foreground">Custom Requirements / Items to Carry (Visible to Assigned Crew)</label>
                <textarea rows={3} value={itemsToCarry} onChange={(e) => setItemsToCarry(e.target.value)} placeholder="4 JBL Tops, 2 Dual Bass, Truss, Generator..." className="w-full rounded-lg border border-border bg-surface-elevated px-3 py-2 text-sm text-white" />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs text-muted-foreground">Client Name *</label>
                <input required value={clientName} onChange={(e) => setClientName(e.target.value)} className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-white" />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs text-muted-foreground">Client Phone *</label>
                <input required value={clientPhone} onChange={(e) => setClientPhone(e.target.value)} className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-white" />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <label className="text-xs text-muted-foreground">Venue / Address *</label>
                <input required value={venue} onChange={(e) => setVenue(e.target.value)} className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-white" />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs text-muted-foreground">Event Date *</label>
                <input type="date" required value={eventDate} onChange={(e) => setEventDate(e.target.value)} className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-white" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1.5">
                  <label className="text-xs text-muted-foreground">Start *</label>
                  <input type="time" required value={startTime} onChange={(e) => setStartTime(e.target.value)} className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-2 text-sm text-white" />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs text-muted-foreground">End *</label>
                  <input type="time" required value={endTime} onChange={(e) => setEndTime(e.target.value)} className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-2 text-sm text-white" />
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs text-muted-foreground">Package Type *</label>
                <input required value={packageType} onChange={(e) => setPackageType(e.target.value)} className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-white" />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs text-muted-foreground">Booking Amount (₹) *</label>
                <input type="number" required value={amount} onChange={(e) => setAmount(e.target.value)} className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-white" />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs text-muted-foreground">Required Crew *</label>
                <input type="number" required min="1" value={requiredCrew} onChange={(e) => setRequiredCrew(e.target.value)} className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-white" />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs text-muted-foreground">Status *</label>
                <select value={status} onChange={(e) => setStatus(e.target.value as DbBookingStatus)} className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-white">
                  <option value="Crew Pending">Crew Pending</option>
                  <option value="Confirmed">Confirmed</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Completed">Completed</option>
                  <option value="Cancelled">Cancelled</option>
                </select>
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <label className="text-xs text-muted-foreground">Admin Notes (Private)</label>
                <input value={notes} onChange={(e) => setNotes(e.target.value)} className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-white" />
              </div>
              <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
                <Button type="button" variant="secondary" size="sm" onClick={() => setModalOpen(false)}>Cancel</Button>
                <Button type="submit" size="sm" disabled={submitting}>{submitting ? "Saving..." : "Save Booking"}</Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
