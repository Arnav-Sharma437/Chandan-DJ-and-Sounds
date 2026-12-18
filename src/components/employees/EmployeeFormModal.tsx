"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";
import { AlertCircle, Upload, X } from "lucide-react";
import { Button } from "@/components/ui";
import type {
  DbEmployeeWithSignedPhoto,
  DbEmployeeType,
  DbEmploymentStatus,
  EmployeeFormValues,
} from "@/types/employee";

interface EmployeeFormModalProps {
  open: boolean;
  mode: "create" | "edit";
  initialEmployee?: DbEmployeeWithSignedPhoto | null;
  onClose: () => void;
  onSubmit: (values: EmployeeFormValues, photoFile: File | null) => Promise<void>;
}

const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"];

function getInitialValues(
  mode: "create" | "edit",
  employee?: DbEmployeeWithSignedPhoto | null
): EmployeeFormValues {
  if (mode === "edit" && employee) {
    return {
      employee_code: employee.employee_code,
      full_name: employee.full_name,
      phone: employee.phone,
      address: employee.address,
      employee_type: employee.employee_type,
      monthly_salary:
        employee.monthly_salary !== null ? String(employee.monthly_salary) : "",
      daily_wage:
        employee.daily_wage !== null ? String(employee.daily_wage) : "",
      non_operational_daily_wage:
        employee.non_operational_daily_wage !== null &&
        employee.non_operational_daily_wage !== undefined
          ? String(employee.non_operational_daily_wage)
          : "",
      joining_date: employee.joining_date,
      status: employee.status,
      login_pin: "",
    };
  }

  return {
    employee_code: "",
    full_name: "",
    phone: "",
    address: "",
    employee_type: "Salary",
    monthly_salary: "",
    daily_wage: "",
    non_operational_daily_wage: "",
    joining_date: new Date().toISOString().slice(0, 10),
    status: "Active",
    login_pin: "",
  };
}

export function EmployeeFormModal({
  open,
  mode,
  initialEmployee,
  onClose,
  onSubmit,
}: EmployeeFormModalProps) {
  const [values, setValues] = useState<EmployeeFormValues>(() =>
    getInitialValues(mode, initialEmployee)
  );
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  if (!open) return null;

  const handlePhotoChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    if (!file) {
      setPhotoFile(null);
      return;
    }

    if (!ALLOWED_MIME_TYPES.includes(file.type)) {
      setFormError("Photo must be a JPG, PNG, or WebP image.");
      e.target.value = "";
      return;
    }

    if (file.size > MAX_PHOTO_BYTES) {
      setFormError("Photo size must be 5 MB or less.");
      e.target.value = "";
      return;
    }

    setFormError(null);
    setPhotoFile(file);
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);

    if (!values.full_name.trim()) {
      setFormError("Full name is required.");
      return;
    }
    if (!values.phone.trim()) {
      setFormError("Phone number is required.");
      return;
    }
    if (!values.address.trim()) {
      setFormError("Address is required.");
      return;
    }
    if (!values.joining_date) {
      setFormError("Joining date is required.");
      return;
    }

    if (values.employee_type === "Salary") {
      const sal = Number(values.monthly_salary);
      if (
        values.monthly_salary.trim() === "" ||
        Number.isNaN(sal) ||
        sal < 0
      ) {
        setFormError("Enter a valid non-negative monthly salary.");
        return;
      }
    } else {
      const wage = Number(values.daily_wage);
      if (values.daily_wage.trim() === "" || Number.isNaN(wage) || wage < 0) {
        setFormError("Enter a valid non-negative operational daily wage.");
        return;
      }
      if (values.non_operational_daily_wage.trim() !== "") {
        const nonOp = Number(values.non_operational_daily_wage);
        if (Number.isNaN(nonOp) || nonOp < 0) {
          setFormError("Enter a valid non-negative non-operational daily wage.");
          return;
        }
      }
    }

    setSubmitting(true);
    try {
      await onSubmit(values, photoFile);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Failed to save employee."
      );
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-border bg-surface shadow-2xl">
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-foreground">
              {mode === "create" ? "Add Staff Member" : "Edit Staff Member"}
            </h2>
            <p className="text-xs text-muted-foreground">
              {mode === "create"
                ? "Create a new employee profile in Supabase."
                : `Updating ${initialEmployee?.full_name ?? "employee"}`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          {formError && (
            <div className="flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>{formError}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">
              Full Name *
            </label>
            <input
              type="text"
              required
              value={values.full_name}
              onChange={(e) =>
                setValues((v) => ({ ...v, full_name: e.target.value }))
              }
              placeholder="Rohan Verma"
              className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Phone Number *
              </label>
              <input
                type="tel"
                required
                value={values.phone}
                onChange={(e) =>
                  setValues((v) => ({ ...v, phone: e.target.value }))
                }
                placeholder="+91 98260 11234"
                className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Joining Date *
              </label>
              <input
                type="date"
                required
                value={values.joining_date}
                onChange={(e) =>
                  setValues((v) => ({ ...v, joining_date: e.target.value }))
                }
                className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">
              Address *
            </label>
            <textarea
              rows={2}
              required
              value={values.address}
              onChange={(e) =>
                setValues((v) => ({ ...v, address: e.target.value }))
              }
              placeholder="House / Street / Locality"
              className="w-full rounded-lg border border-border bg-surface-elevated px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Employee Type *
              </label>
              <select
                value={values.employee_type}
                onChange={(e) =>
                  setValues((v) => ({
                    ...v,
                    employee_type: e.target.value as DbEmployeeType,
                  }))
                }
                className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
              >
                <option value="Salary">Salary</option>
                <option value="Daily Wages">Daily Wages</option>
              </select>
            </div>

            {values.employee_type === "Salary" ? (
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">
                  Monthly Salary (₹) *
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  value={values.monthly_salary}
                  onChange={(e) =>
                    setValues((v) => ({ ...v, monthly_salary: e.target.value }))
                  }
                  placeholder="25000"
                  className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
                />
              </div>
            ) : (
              <>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted-foreground">
                    Operational Daily Wage (₹) *
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={values.daily_wage}
                    onChange={(e) =>
                      setValues((v) => ({ ...v, daily_wage: e.target.value }))
                    }
                    placeholder="700"
                    className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted-foreground">
                    Non-Operational Daily Wage (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={values.non_operational_daily_wage}
                    onChange={(e) =>
                      setValues((v) => ({
                        ...v,
                        non_operational_daily_wage: e.target.value,
                      }))
                    }
                    placeholder="400"
                    className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
                  />
                </div>
              </>
            )}

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Status *
              </label>
              <select
                value={values.status}
                onChange={(e) =>
                  setValues((v) => ({
                    ...v,
                    status: e.target.value as DbEmploymentStatus,
                  }))
                }
                className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">
              Employee Login PIN / Password{" "}
              {mode === "create" || !initialEmployee?.profile_id
                ? "* (min 6 characters)"
                : "(Optional — leave blank to keep existing PIN)"}
            </label>
            <input
              type="text"
              minLength={6}
              required={mode === "create" || !initialEmployee?.profile_id}
              value={values.login_pin ?? ""}
              onChange={(e) =>
                setValues((v) => ({ ...v, login_pin: e.target.value }))
              }
              placeholder={
                mode === "create" || !initialEmployee?.profile_id
                  ? "e.g. 123456"
                  : "Enter new 6+ char PIN to reset"
              }
              className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">
              Employee Photo (Optional, JPG/PNG/WebP, max 5 MB)
            </label>
            <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-dashed border-border bg-surface-elevated/60 px-3.5 py-2.5 text-xs text-muted-foreground hover:border-brand/50 hover:text-foreground">
              <span className="flex items-center gap-2 truncate">
                <Upload className="h-4 w-4 shrink-0 text-violet-400" />
                {photoFile
                  ? photoFile.name
                  : initialEmployee?.photo_url
                    ? "Replace existing photo..."
                    : "Choose photo file..."}
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handlePhotoChange}
                className="sr-only"
              />
            </label>
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-border pt-4">
            <Button
              variant="secondary"
              size="sm"
              onClick={onClose}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={submitting}>
              {submitting
                ? "Saving..."
                : mode === "create"
                  ? "Create Employee"
                  : "Save Changes"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
