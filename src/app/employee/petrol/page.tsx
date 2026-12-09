"use client";

import React, { useEffect, useState } from "react";
import { Fuel, Shield } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useEmployeePortal } from "@/components/layout/EmployeeShell";
import { PageHeader } from "@/components/ui/PageHeader";
import { Badge } from "@/components/ui/Badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { StatCard } from "@/components/ui/StatCard";
import { formatINR } from "@/data/mockData";
import type { DbPetrolAllowance } from "@/types/operations";

export default function EmployeePetrolPage() {
  const { context } = useEmployeePortal();
  const employee = context?.employee;

  const [records, setRecords] = useState<DbPetrolAllowance[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!employee) return;
    let cancelled = false;
    const supabase = createClient();

    supabase
      .from("petrol_allowances")
      .select("*")
      .eq("employee_id", employee.id)
      .order("allowance_date", { ascending: false })
      .then(({ data, error: fetchError }) => {
        if (cancelled) return;
        if (fetchError) {
          setError(fetchError.message);
        } else {
          setRecords((data ?? []) as DbPetrolAllowance[]);
        }
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [employee]);

  const qualifyingDays = records.filter(
    (r) => r.brought_bike && r.is_qualifying_day
  ).length;
  const totalAmount = records.reduce((sum, r) => sum + r.amount, 0);

  const columns: Column<DbPetrolAllowance>[] = [
    {
      key: "date",
      header: "Date",
      render: (r) => (
        <span className="font-medium text-foreground">{r.allowance_date}</span>
      ),
    },
    {
      key: "bike",
      header: "Own Bike",
      render: (r) => (
        <Badge variant={r.brought_bike ? "success" : "default"}>
          {r.brought_bike ? "Yes" : "No"}
        </Badge>
      ),
    },
    {
      key: "qualifying",
      header: "Qualifying Day",
      render: (r) => (
        <Badge variant={r.is_qualifying_day ? "info" : "default"}>
          {r.is_qualifying_day ? "Qualifying" : "Not Qualifying"}
        </Badge>
      ),
    },
    {
      key: "amount",
      header: "Allowance",
      render: (r) => (
        <span className="font-semibold text-emerald-400">
          {formatINR(r.amount)}
        </span>
      ),
    },
    {
      key: "notes",
      header: "Notes",
      render: (r) => (
        <span className="text-xs text-muted-foreground">{r.notes || "—"}</span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Petrol Allowance"
        description="Fixed ₹40 per qualifying working day when you bring your own bike (Admin-managed)."
        actions={
          <Badge variant="default">
            <Shield className="h-3 w-3" />
            Read-Only
          </Badge>
        }
      />

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-sm text-rose-200">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <StatCard
          label="Qualifying Bike Days"
          value={`${qualifyingDays}`}
          icon={Fuel}
          tone="purple"
        />
        <StatCard
          label="Total Petrol Allowance"
          value={formatINR(totalAmount)}
          subtitle="Fixed ₹40 / qualifying day"
          icon={Fuel}
          tone="emerald"
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Allowance History</CardTitle>
          <CardDescription>
            Date-wise petrol allowance records managed by Admin
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Loading petrol allowance records...
            </p>
          ) : (
            <DataTable
              columns={columns}
              data={records}
              keyExtractor={(r) => r.id}
              emptyMessage="No petrol allowance records found."
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
