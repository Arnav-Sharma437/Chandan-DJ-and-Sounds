"use client";

import React from "react";
import { Calendar, IndianRupee, MapPin, Phone, Shield, User } from "lucide-react";
import { useEmployeePortal } from "@/components/layout/EmployeeShell";
import { PageHeader } from "@/components/ui/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { formatINR } from "@/data/mockData";

export default function EmployeeProfilePage() {
  const { context } = useEmployeePortal();
  const employee = context?.employee;

  if (!employee) return null;

  const payLabel =
    employee.employee_type === "Salary"
      ? `${formatINR(employee.monthly_salary ?? 0)} / month`
      : `${formatINR(employee.daily_wage ?? 0)} / day`;

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Profile"
        description="View your registered employment details. Contact Admin for any profile corrections."
      />

      <Card>
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            {employee.signed_photo_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={employee.signed_photo_url}
                alt={employee.full_name}
                className="h-20 w-20 rounded-2xl object-cover ring-2 ring-brand/40"
              />
            ) : (
              <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-brand/20 text-xl font-bold text-brand-light">
                {employee.full_name.slice(0, 2).toUpperCase()}
              </div>
            )}
            <div>
              <CardTitle className="text-xl">{employee.full_name}</CardTitle>
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                <Badge variant="purple">{employee.employee_code}</Badge>
                <Badge
                  variant={employee.status === "Active" ? "success" : "danger"}
                >
                  {employee.status}
                </Badge>
                <Badge variant="info">{employee.employee_type}</Badge>
              </div>
            </div>
          </div>
          <Badge variant="default">
            <Shield className="h-3 w-3" />
            Read-Only Profile
          </Badge>
        </CardHeader>

        <CardContent>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-border bg-surface-elevated p-4">
              <p className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                <User className="h-3.5 w-3.5 text-brand-light" />
                Login Email
              </p>
              <p className="mt-1 text-sm font-semibold text-foreground">
                {context?.email || "—"}
              </p>
            </div>

            <div className="rounded-xl border border-border bg-surface-elevated p-4">
              <p className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                <Phone className="h-3.5 w-3.5 text-brand-light" />
                Mobile Number
              </p>
              <p className="mt-1 text-sm font-semibold text-foreground">
                {employee.phone}
              </p>
            </div>

            <div className="rounded-xl border border-border bg-surface-elevated p-4">
              <p className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                <IndianRupee className="h-3.5 w-3.5 text-brand-light" />
                {employee.employee_type === "Salary"
                  ? "Monthly Salary"
                  : "Daily Wage"}
              </p>
              <p className="mt-1 text-sm font-semibold text-foreground">
                {payLabel}
              </p>
            </div>

            <div className="rounded-xl border border-border bg-surface-elevated p-4">
              <p className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                <Calendar className="h-3.5 w-3.5 text-brand-light" />
                Joining Date
              </p>
              <p className="mt-1 text-sm font-semibold text-foreground">
                {employee.joining_date}
              </p>
            </div>

            <div className="rounded-xl border border-border bg-surface-elevated p-4 sm:col-span-2">
              <p className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                <MapPin className="h-3.5 w-3.5 text-brand-light" />
                Address
              </p>
              <p className="mt-1 text-sm font-semibold text-foreground">
                {employee.address}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
