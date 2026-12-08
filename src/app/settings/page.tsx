"use client";

import { useState } from "react";
import { Check, Save } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  PageHeader,
} from "@/components/ui";

export default function SettingsPage() {
  const [saved, setSaved] = useState(false);
  const [petrolRate, setPetrolRate] = useState("15");
  const [lateFine, setLateFine] = useState("300");
  const [payrollDay, setPayrollDay] = useState("7");
  const [peakSeason, setPeakSeason] = useState(true);

  const handleSave = () => {
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Configure business details, payroll cycle defaults, allowances, and season mode."
        actions={
          <Button size="sm" onClick={handleSave}>
            {saved ? (
              <>
                <Check className="h-4 w-4" />
                Saved
              </>
            ) : (
              <>
                <Save className="h-4 w-4" />
                Save Changes
              </>
            )}
          </Button>
        }
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Business Profile</CardTitle>
            <CardDescription>
              Organization identity for payslips and crew dispatch sheets
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Company Name
              </label>
              <input
                type="text"
                defaultValue="Chandan DJ & Sounds"
                className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground focus:border-brand focus:outline-none"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Base City / Operations Hub
              </label>
              <input
                type="text"
                defaultValue="Indore, Madhya Pradesh"
                className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground focus:border-brand focus:outline-none"
              />
            </div>
            <div className="flex items-center justify-between rounded-lg border border-border bg-surface-elevated/70 px-4 py-3">
              <div>
                <p className="text-sm font-medium text-foreground">
                  Peak Wedding Season Mode
                </p>
                <p className="text-xs text-muted-foreground">
                  Prioritize event dispatch alerts over off-season tasks
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPeakSeason((p) => !p)}
                className="cursor-pointer"
              >
                <Badge variant={peakSeason ? "success" : "default"}>
                  {peakSeason ? "Active" : "Off-Season"}
                </Badge>
              </button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Payroll &amp; Allowance Rules</CardTitle>
            <CardDescription>
              Default rates used across Salary, Petrol, and Uniform &amp; Fine modules
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Petrol Allowance Rate (₹ / km)
              </label>
              <input
                type="number"
                value={petrolRate}
                onChange={(e) => setPetrolRate(e.target.value)}
                className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground focus:border-brand focus:outline-none"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Standard Late Arrival Fine (₹)
              </label>
              <input
                type="number"
                value={lateFine}
                onChange={(e) => setLateFine(e.target.value)}
                className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground focus:border-brand focus:outline-none"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Monthly Salary Payout Day
              </label>
              <input
                type="number"
                value={payrollDay}
                onChange={(e) => setPayrollDay(e.target.value)}
                className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground focus:border-brand focus:outline-none"
              />
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
