"use client";

import React, { useState } from "react";
import {
  AlertCircle,
  Calendar,
  Camera,
  CheckCircle2,
  IndianRupee,
  MapPin,
  Phone,
  Save,
  User,
} from "lucide-react";
import { useEmployeePortal } from "@/components/layout/EmployeeShell";
import { createClient } from "@/lib/supabase/client";
import { PageHeader } from "@/components/ui/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { formatINR } from "@/lib/format";

export default function EmployeeProfilePage() {
  const { context, refreshContext } = useEmployeePortal();
  const employee = context?.employee;

  const [phone, setPhone] = useState(employee?.phone ?? "");
  const [address, setAddress] = useState(employee?.address ?? "");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  if (!employee) return null;

  const payLabel =
    employee.employee_type === "Salary"
      ? `${formatINR(employee.monthly_salary ?? 0)} / month`
      : `Op: ${formatINR(employee.daily_wage ?? 0)}/day · Non-Op: ${formatINR(
          employee.non_operational_daily_wage ?? employee.daily_wage ?? 0
        )}/day`;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(null);

    try {
      const supabase = createClient();
      let nextPhotoPath = employee.photo_url;

      if (photoFile) {
        const cleanName = photoFile.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        const path = `${employee.id}/${Date.now()}-${cleanName}`;
        const { error: uploadErr } = await supabase.storage
          .from("employee-photos")
          .upload(path, photoFile, { upsert: true });

        if (uploadErr) {
          throw new Error(`Photo upload failed: ${uploadErr.message}`);
        }
        nextPhotoPath = path;
      }

      const { error: rpcError } = await supabase.rpc(
        "update_my_personal_details",
        {
          p_phone: phone.trim() || null,
          p_address: address.trim() || null,
          p_photo_url: nextPhotoPath,
        }
      );

      if (rpcError) {
        throw new Error(rpcError.message);
      }

      setPhotoFile(null);
      await refreshContext();
      setSuccess("Personal details updated successfully.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update personal details."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Profile"
        description="View your employment details and update your photo, phone, or address."
      />

      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-sm text-rose-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-sm text-emerald-800">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
          <span>{success}</span>
        </div>
      )}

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
                <Badge
                  variant={employee.status === "Active" ? "success" : "danger"}
                >
                  {employee.status}
                </Badge>
                <Badge variant="info">{employee.employee_type}</Badge>
              </div>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-border bg-surface-elevated p-4">
              <p className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                <User className="h-3.5 w-3.5 text-brand-light" />
                Account Login
              </p>
              <p className="mt-1 truncate text-sm font-semibold text-foreground">
                {context?.email || "—"}
              </p>
            </div>

            <div className="rounded-xl border border-border bg-surface-elevated p-4">
              <p className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                <IndianRupee className="h-3.5 w-3.5 text-brand-light" />
                Pay Configuration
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
          </div>

          <form
            onSubmit={handleSave}
            className="space-y-4 border-t border-border pt-5"
          >
            <h3 className="text-sm font-semibold text-foreground">
              Edit Personal Details
            </h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <Phone className="h-3.5 w-3.5" /> Mobile Number
                </label>
                <input
                  type="text"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground focus:border-brand focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <Camera className="h-3.5 w-3.5" /> Update Profile Photo
                </label>
                <label className="flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-dashed border-border bg-surface-elevated px-3 text-xs text-muted-foreground hover:border-brand/50">
                  <span className="truncate">
                    {photoFile ? photoFile.name : "Choose new photo (optional)"}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => setPhotoFile(e.target.files?.[0] ?? null)}
                  />
                </label>
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <label className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <MapPin className="h-3.5 w-3.5" /> Address
                </label>
                <input
                  type="text"
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground focus:border-brand focus:outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <Button type="submit" size="sm" disabled={saving}>
                <Save className="h-4 w-4" />
                {saving ? "Saving..." : "Save Personal Details"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
