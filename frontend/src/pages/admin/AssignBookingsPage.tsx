import { useCallback, useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, RefreshCw, Trash2, UserPlus } from "lucide-react";
import { apiRequest } from "@/lib/api";
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, PageHeader } from "@/components/ui";
import type { DbBookingWithAssignments } from "@/types/booking";
import type { DbEmployee } from "@/types/employee";

interface ApiBooking extends Omit<DbBookingWithAssignments, "booking_assignments"> {
  assignments: Array<{
    id: string;
    booking_id: string;
    employee_id: string;
    assigned_at: string;
    employee: { id: string; full_name: string; phone?: string } | null;
  }>;
}

export function AssignBookingsPage() {
  const [bookings, setBookings] = useState<ApiBooking[]>([]);
  const [employees, setEmployees] = useState<DbEmployee[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [bkRes, empRes] = await Promise.all([
        apiRequest<{ bookings: ApiBooking[] }>("/api/admin/bookings"),
        apiRequest<{ employees: DbEmployee[] }>("/api/admin/employees"),
      ]);
      const open = bkRes.bookings.filter((b) => b.status !== "Cancelled");
      setBookings(open);
      setEmployees(empRes.employees.filter((e) => e.status === "Active"));
      if (open.length > 0 && !open.some((b) => b.id === selectedId)) {
        setSelectedId(open[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load assignments.");
    } finally {
      setLoading(false);
    }
  }, [selectedId]);

  useEffect(() => {
    void load();
  }, [load]);

  const selected = bookings.find((b) => b.id === selectedId) ?? bookings[0];
  const assignedIds = new Set((selected?.assignments ?? []).map((a) => a.employee_id));
  const available = employees.filter((e) => !assignedIds.has(e.id));

  const handleAssign = async (emp: DbEmployee) => {
    if (!selected) return;
    setBusyId(emp.id);
    setError(null);
    setSuccess(null);
    try {
      await apiRequest(`/api/admin/bookings/${selected.id}/assign`, {
        method: "POST",
        body: JSON.stringify({ employee_id: emp.id }),
      });
      setSuccess(`Assigned ${emp.full_name} to ${selected.event_title}.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to assign.");
    } finally {
      setBusyId(null);
    }
  };

  const handleRemove = async (assignmentId: string) => {
    setBusyId(assignmentId);
    setError(null);
    setSuccess(null);
    try {
      await apiRequest(`/api/admin/bookings/assignments/${assignmentId}`, { method: "DELETE" });
      setSuccess("Assignment removed.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to remove.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Assign Bookings"
        description="Assign active crew members to upcoming events."
        actions={
          <Button variant="secondary" size="sm" onClick={() => void load()} disabled={loading}>
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Refresh
          </Button>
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

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Bookings ({bookings.length})</CardTitle>
            <CardDescription>Select a booking to manage crew</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {bookings.map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => setSelectedId(b.id)}
                className={`w-full rounded-xl border p-3 text-left cursor-pointer ${
                  b.id === selected?.id ? "border-amber-400 bg-amber-500/15" : "border-border bg-surface-elevated"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold text-white truncate">{b.event_title}</p>
                  <Badge variant="purple">{b.assignments.length}/{b.required_crew}</Badge>
                </div>
                <p className="text-xs text-muted-foreground">{b.event_date} &bull; {b.venue}</p>
              </button>
            ))}
          </CardContent>
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>{selected?.event_title ?? "Select Booking"}</CardTitle>
            <CardDescription>
              {selected ? `${selected.event_date} (${selected.start_time.slice(0, 5)}–${selected.end_time.slice(0, 5)})` : ""}
            </CardDescription>
          </CardHeader>
          {selected && (
            <CardContent className="space-y-5">
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase text-muted-foreground">Assigned Crew ({selected.assignments.length})</p>
                {selected.assignments.length === 0 ? (
                  <p className="text-xs text-muted-foreground">No staff assigned yet.</p>
                ) : (
                  selected.assignments.map((a) => (
                    <div key={a.id} className="flex items-center justify-between rounded-xl border border-border bg-surface-elevated p-3">
                      <p className="text-sm font-semibold text-white">{a.employee?.full_name ?? "Staff"}</p>
                      <Button variant="ghost" size="sm" disabled={busyId === a.id} onClick={() => void handleRemove(a.id)} className="text-rose-400">
                        <Trash2 className="h-3.5 w-3.5" /> Remove
                      </Button>
                    </div>
                  ))
                )}
              </div>

              <div className="space-y-2 border-t border-border pt-4">
                <p className="text-xs font-semibold uppercase text-muted-foreground">Available Active Staff ({available.length})</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {available.map((emp) => (
                    <button
                      key={emp.id}
                      type="button"
                      disabled={busyId === emp.id}
                      onClick={() => void handleAssign(emp)}
                      className="flex items-center justify-between rounded-xl border border-border bg-surface-elevated p-3 text-left hover:border-amber-400 cursor-pointer"
                    >
                      <div>
                        <p className="text-sm font-semibold text-white">{emp.full_name}</p>
                        <p className="text-xs text-muted-foreground">{emp.phone}</p>
                      </div>
                      <Badge variant="purple"><UserPlus className="h-3 w-3" /> Assign</Badge>
                    </button>
                  ))}
                </div>
              </div>
            </CardContent>
          )}
        </Card>
      </div>
    </div>
  );
}
