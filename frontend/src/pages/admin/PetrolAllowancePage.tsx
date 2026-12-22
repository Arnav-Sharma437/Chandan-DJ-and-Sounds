import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Bike, Fuel, IndianRupee, RefreshCw, User } from "lucide-react";
import { apiRequest } from "@/lib/api";
import { formatINR } from "@/lib/format";
import { Badge, Button, DataTable, PageHeader, StatCard, type Column } from "@/components/ui";
import type { DbEmployee } from "@/types/employee";
import type { DbPetrolAllowance } from "@/types/operations";

export function PetrolAllowancePage() {
  const todayStr = new Date().toISOString().slice(0, 10);
  const [records, setRecords] = useState<DbPetrolAllowance[]>([]);
  const [employees, setEmployees] = useState<DbEmployee[]>([]);
  const [selectedMonth, setSelectedMonth] = useState(todayStr.slice(0, 7));
  const [busyEmpId, setBusyEmpId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [petRes, empRes] = await Promise.all([
        apiRequest<{ records: DbPetrolAllowance[] }>("/api/petrol"),
        apiRequest<{ employees: DbEmployee[] }>("/api/admin/employees"),
      ]);
      setRecords(petRes.records);
      setEmployees(empRes.employees.filter((e) => e.status === "Active"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load petrol records.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleQuickBike = async (emp: DbEmployee) => {
    setBusyEmpId(emp.id);
    setError(null);
    setSuccess(null);
    try {
      await apiRequest("/api/admin/petrol", {
        method: "POST",
        body: JSON.stringify({
          employee_id: emp.id,
          allowance_date: todayStr,
          brought_bike: true,
          is_qualifying_day: true,
          notes: "Quick ₹40 bike entry",
        }),
      });
      setSuccess(`Added ₹40 petrol allowance for ${emp.full_name}.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add petrol allowance.");
    } finally {
      setBusyEmpId(null);
    }
  };

  const filtered = records.filter((r) => !selectedMonth || r.allowance_date.startsWith(selectedMonth));

  const columns: Column<DbPetrolAllowance>[] = [
    { key: "emp", header: "Staff Member", render: (r) => <span className="font-semibold text-white">{r.employee?.full_name ?? "Staff"}</span> },
    { key: "date", header: "Date", render: (r) => <span className="font-mono text-xs text-white">{r.allowance_date}</span> },
    {
      key: "bike",
      header: "Own Bike",
      align: "center",
      render: (r) => <Badge variant={r.brought_bike ? "success" : "default"}>{r.brought_bike ? "Yes" : "No"}</Badge>,
    },
    {
      key: "amount",
      header: "Amount",
      align: "right",
      render: (r) => <span className="font-bold text-emerald-400">{formatINR(Number(r.amount))}</span>,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Petrol Allowance"
        description="Fixed ₹40 per qualifying working day when the employee brings their own bike (no distance limit)."
        actions={
          <div className="flex items-center gap-2">
            <input type="month" value={selectedMonth} onChange={(e) => setSelectedMonth(e.target.value)} className="h-9 rounded-lg border border-border bg-surface-elevated px-2.5 text-xs text-white" />
            <Button variant="secondary" size="sm" onClick={() => void load()} disabled={loading}>
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Refresh
            </Button>
          </div>
        }
      />

      {error && <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-300">{error}</div>}
      {success && <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-300">{success}</div>}

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Fixed Daily Rate" value="₹40" icon={Bike} tone="purple" />
        <StatCard label="Qualifying Days" value={filtered.filter((r) => r.brought_bike && r.is_qualifying_day).length} icon={Fuel} tone="sky" />
        <StatCard label="Total Allowance" value={formatINR(filtered.reduce((s, r) => s + Number(r.amount), 0))} icon={IndianRupee} tone="emerald" />
      </div>

      <div className="space-y-3">
        {employees.map((emp) => {
          const empRows = filtered.filter((r) => r.employee_id === emp.id);
          const empTotal = empRows.reduce((s, r) => s + Number(r.amount), 0);
          const loggedToday = records.some((r) => r.employee_id === emp.id && r.allowance_date === todayStr);
          return (
            <div key={emp.id} className="rounded-2xl border border-amber-500/35 bg-surface/95 p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <User className="h-4 w-4 text-amber-400" />
                  <span className="font-semibold text-white">{emp.full_name}</span>
                </div>
                <Link to={`/employees/${emp.id}`} className="inline-flex items-center gap-1 text-xs font-semibold text-amber-300">
                  View Details <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Total Allowance</span>
                <span className="font-bold text-white">{empTotal > 0 ? formatINR(empTotal) : "₹ —"}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Last Entry</span>
                <span className="font-mono text-xs text-foreground">{empRows[0]?.allowance_date ?? "—"}</span>
              </div>
              <div className="flex justify-end">
                {loggedToday ? (
                  <Badge variant="success">Logged Today</Badge>
                ) : (
                  <Button size="sm" variant="secondary" disabled={busyEmpId === emp.id} onClick={() => void handleQuickBike(emp)}>
                    <Bike className="h-3.5 w-3.5 text-amber-400" /> + ₹40 Bike Today
                  </Button>
                )}
              </div>
            </div>
          );
        })}

        <div className="rounded-2xl border border-amber-500/45 bg-surface/95 p-4 space-y-1.5 text-sm">
          <p className="text-xs font-bold uppercase text-amber-300">PETROL RULE</p>
          <div className="flex justify-between"><span className="text-muted-foreground">Bike Allowance</span><span className="font-bold text-white">₹40 / qualifying day</span></div>
          <div className="flex justify-between"><span className="text-muted-foreground">Condition</span><span className="text-emerald-400">Own bike brought (No distance limit)</span></div>
        </div>
      </div>

      <DataTable columns={columns} data={filtered} keyExtractor={(r) => r.id} emptyMessage="No petrol records." />
    </div>
  );
}
