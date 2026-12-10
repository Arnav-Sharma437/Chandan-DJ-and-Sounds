"use client";

import React, { useEffect, useState } from "react";
import { Shield, Shirt } from "lucide-react";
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
import type { DbUniformFine } from "@/types/operations";

export default function EmployeeFinesPage() {
  const { context } = useEmployeePortal();
  const employee = context?.employee;

  const [fines, setFines] = useState<DbUniformFine[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!employee) return;
    let cancelled = false;
    const supabase = createClient();

    supabase
      .from("uniform_fines")
      .select("*")
      .eq("employee_id", employee.id)
      .order("fine_date", { ascending: false })
      .then(({ data, error: fetchError }) => {
        if (cancelled) return;
        if (fetchError) {
          setError(fetchError.message);
        } else {
          setFines((data ?? []) as DbUniformFine[]);
        }
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [employee]);

  const activeFines = fines.filter((f) => f.status !== "Waived");
  const totalActiveAmount = activeFines.reduce((sum, f) => sum + f.amount, 0);

  const columns: Column<DbUniformFine>[] = [
    {
      key: "date",
      header: "Fine Date",
      render: (f) => (
        <span className="font-medium text-foreground">{f.fine_date}</span>
      ),
    },
    {
      key: "reason",
      header: "Reason / Remarks",
      render: (f) => <span className="text-sm text-foreground">{f.reason}</span>,
    },
    {
      key: "amount",
      header: "Amount",
      render: (f) => (
        <span className="font-semibold text-rose-400">
          {formatINR(f.amount)}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (f) => (
        <Badge
          variant={
            f.status === "Waived"
              ? "success"
              : f.status === "Deducted"
              ? "info"
              : "danger"
          }
        >
          {f.status}
        </Badge>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Uniform Fines"
        description="Fixed ₹100 fine for not wearing required summer/winter uniform (Admin-managed)."
        actions={
          <Badge variant="default">
            <Shield className="h-3 w-3" />
            Read-Only
          </Badge>
        }
      />

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-sm text-rose-800">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <StatCard
          label="Active / Deducted Fines"
          value={`${activeFines.length}`}
          icon={Shirt}
          tone="rose"
        />
        <StatCard
          label="Total Active Fine Amount"
          value={formatINR(totalActiveAmount)}
          subtitle="Waived fines excluded"
          icon={Shirt}
          tone="amber"
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Uniform Fine History</CardTitle>
          <CardDescription>
            Summer: T-shirt, jeans &amp; shoes · Winter: Hoodie, jeans &amp;
            shoes
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Loading uniform fines...
            </p>
          ) : (
            <DataTable
              columns={columns}
              data={fines}
              keyExtractor={(f) => f.id}
              emptyMessage="No uniform fines recorded."
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
