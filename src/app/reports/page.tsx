import { BarChart3, CalendarClock, Download, IndianRupee, Users } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  PageHeader,
  StatCard,
} from "@/components/ui";
import {
  ADVANCE_PAYMENTS,
  BOOKINGS,
  EMPLOYEES,
  PETROL_ALLOWANCES,
  SALARY_RECORDS,
  formatINR,
} from "@/data/mockData";

export default function ReportsPage() {
  const totalBookingValue = BOOKINGS.reduce((s, b) => s + b.amount, 0);
  const totalPayroll = SALARY_RECORDS.reduce((s, r) => s + r.netPayable, 0);
  const totalAdvances = ADVANCE_PAYMENTS.reduce((s, a) => s + a.amount, 0);
  const totalPetrol = PETROL_ALLOWANCES.reduce((s, p) => s + p.amount, 0);

  const roleCounts = EMPLOYEES.reduce<Record<string, number>>((acc, emp) => {
    acc[emp.role] = (acc[emp.role] ?? 0) + 1;
    return acc;
  }, {});

  const costBreakdown = [
    { label: "Staff Salaries (Net)", amount: totalPayroll, pct: 78 },
    { label: "Advance Disbursements", amount: totalAdvances, pct: 14 },
    { label: "Petrol Allowances", amount: totalPetrol, pct: 8 },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports"
        description="Monthly financial, attendance, and crew utilization summaries for Chandan DJ & Sounds."
        actions={
          <Button variant="secondary" size="sm">
            <Download className="h-4 w-4" />
            Export Summary
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Booking Revenue"
          value={formatINR(totalBookingValue)}
          subtitle="5 events in cycle"
          icon={CalendarClock}
          tone="emerald"
        />
        <StatCard
          label="Payroll Outflow"
          value={formatINR(totalPayroll)}
          subtitle="Net payable"
          icon={IndianRupee}
          tone="purple"
        />
        <StatCard
          label="Advance Exposure"
          value={formatINR(totalAdvances)}
          subtitle="Across 4 staff"
          icon={BarChart3}
          tone="amber"
        />
        <StatCard
          label="Active Crew Size"
          value={EMPLOYEES.length}
          subtitle="6 specialized roles"
          icon={Users}
          tone="sky"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Monthly Cost Distribution</CardTitle>
            <CardDescription>
              Breakdown of staff compensation, advances, and fuel claims
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {costBreakdown.map((item) => (
              <div key={item.label} className="space-y-1.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium text-foreground">
                    {item.label}
                  </span>
                  <span className="font-semibold text-violet-300">
                    {formatINR(item.amount)} ({item.pct}%)
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-elevated">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-violet-600 to-indigo-400"
                    style={{ width: `${item.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Crew Role Composition</CardTitle>
            <CardDescription>
              Headcount distribution across DJ, audio, lighting, and logistics
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {Object.entries(roleCounts).map(([role, count]) => (
              <div
                key={role}
                className="flex items-center justify-between rounded-lg border border-border/80 bg-surface-elevated/60 px-4 py-3"
              >
                <span className="text-sm font-medium text-foreground">
                  {role}
                </span>
                <Badge variant="purple">{count} Staff</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
