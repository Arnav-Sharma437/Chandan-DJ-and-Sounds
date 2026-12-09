"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  MapPin,
  Pencil,
  Phone,
  Power,
  RefreshCw,
  UserPlus,
  Users,
} from "lucide-react";
import {
  Badge,
  Button,
  DataTable,
  PageHeader,
  SearchFilterBar,
  StatCard,
  type Column,
} from "@/components/ui";
import { EmployeeFormModal } from "@/components/employees/EmployeeFormModal";
import { createClient } from "@/lib/supabase/client";
import { formatINR } from "@/data/mockData";
import type {
  DbEmployee,
  DbEmployeeWithSignedPhoto,
  EmployeeFormValues,
} from "@/types/employee";

const PHOTO_BUCKET = "employee-photos";

export default function EmployeesPage() {
  const [employees, setEmployees] = useState<DbEmployeeWithSignedPhoto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"create" | "edit">("create");
  const [provisioningId, setProvisioningId] = useState<string | null>(null);

  const provisionEmployeeLogin = async (
    employeeId: string
  ): Promise<{ ok: boolean; error?: string }> => {
    const res = await fetch("/api/admin/employees/provision", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ employeeId }),
    });
    const json = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      error?: string;
    };
    if (!res.ok || !json.ok) {
      return {
        ok: false,
        error: json.error ?? "Failed to provision employee OTP login.",
      };
    }
    return { ok: true };
  };

  const handleManualProvision = async (emp: DbEmployeeWithSignedPhoto) => {
    setProvisioningId(emp.id);
    setError(null);
    const result = await provisionEmployeeLogin(emp.id);
    setProvisioningId(null);
    if (!result.ok) {
      setError(result.error ?? "Failed to provision employee OTP login.");
      return;
    }
    await fetchEmployees();
    showSuccess(
      `Provisioned Mobile OTP login for ${emp.full_name} (${emp.phone}).`
    );
  };
  const [editingEmployee, setEditingEmployee] =
    useState<DbEmployeeWithSignedPhoto | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const loadEmployees = useCallback(async () => {
    const supabase = createClient();
    let {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session) {
      const { data: refreshed } = await supabase.auth.refreshSession();
      session = refreshed.session;
    }

    if (!session) {
      throw new Error(
        "Your browser session is not active. Please sign out and sign in again as Admin."
      );
    }

    const { data, error: fetchError } = await supabase
      .from("employees")
      .select("*")
      .order("created_at", { ascending: false });

    if (fetchError) {
      if (
        fetchError.code === "42501" ||
        fetchError.message.toLowerCase().includes("permission denied")
      ) {
        throw new Error(
          `${fetchError.message} — Please execute supabase/migrations/20261209000002_verify_employees_permissions.sql in Supabase SQL Editor and refresh.`
        );
      }
      throw new Error(fetchError.message);
    }

    const rows = (data ?? []) as DbEmployee[];

    return Promise.all(
      rows.map(async (emp) => {
        if (!emp.photo_url) {
          return { ...emp, signed_photo_url: null };
        }
        const { data: signed } = await supabase.storage
          .from(PHOTO_BUCKET)
          .createSignedUrl(emp.photo_url, 3600);
        return {
          ...emp,
          signed_photo_url: signed?.signedUrl ?? null,
        };
      })
    );
  }, []);

  const fetchEmployees = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const withPhotos = await loadEmployees();
      setEmployees(withPhotos);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to load employees from Supabase."
      );
    } finally {
      setLoading(false);
    }
  }, [loadEmployees]);

  useEffect(() => {
    let cancelled = false;
    loadEmployees()
      .then((withPhotos) => {
        if (!cancelled) {
          setEmployees(withPhotos);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Failed to load employees from Supabase."
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [loadEmployees]);

  const showSuccess = (msg: string) => {
    setSuccessMessage(msg);
    setTimeout(() => {
      setSuccessMessage((current) => (current === msg ? null : current));
    }, 4000);
  };

  const uploadEmployeePhoto = async (
    employeeId: string,
    file: File
  ): Promise<string> => {
    const supabase = createClient();
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const filePath = `${employeeId}/${Date.now()}-${safeName}`;

    const { error: uploadError } = await supabase.storage
      .from(PHOTO_BUCKET)
      .upload(filePath, file, {
        cacheControl: "3600",
        upsert: false,
      });

    if (uploadError) {
      throw new Error(`Photo upload failed: ${uploadError.message}`);
    }

    return filePath;
  };

  const handleModalSubmit = async (
    values: EmployeeFormValues,
    photoFile: File | null
  ) => {
    const supabase = createClient();
    const isSalary = values.employee_type === "Salary";

    const payload = {
      employee_code: values.employee_code.trim(),
      full_name: values.full_name.trim(),
      phone: values.phone.trim(),
      address: values.address.trim(),
      employee_type: values.employee_type,
      monthly_salary: isSalary ? Number(values.monthly_salary) : null,
      daily_wage: !isSalary ? Number(values.daily_wage) : null,
      joining_date: values.joining_date,
      status: values.status,
    };

    if (modalMode === "create") {
      const { data: created, error: insertError } = await supabase
        .from("employees")
        .insert({ ...payload, profile_id: null })
        .select("id")
        .single();

      if (insertError || !created) {
        throw new Error(insertError?.message ?? "Failed to create employee.");
      }

      if (photoFile) {
        const photoPath = await uploadEmployeePhoto(created.id, photoFile);
        const { error: photoUpdateError } = await supabase
          .from("employees")
          .update({ photo_url: photoPath })
          .eq("id", created.id);

        if (photoUpdateError) {
          throw new Error(
            `Employee created, but failed to link photo: ${photoUpdateError.message}`
          );
        }
      }

      const provisionResult = await provisionEmployeeLogin(created.id);

      setModalOpen(false);
      await fetchEmployees();
      if (!provisionResult.ok) {
        setError(
          `Employee saved, but OTP login provisioning needs attention: ${provisionResult.error}`
        );
      } else {
        showSuccess(
          `Added ${payload.full_name} (${payload.employee_code}) and provisioned Mobile OTP login.`
        );
      }
      return;
    }

    if (!editingEmployee) {
      throw new Error("No employee selected for editing.");
    }

    let nextPhotoPath = editingEmployee.photo_url;
    if (photoFile) {
      nextPhotoPath = await uploadEmployeePhoto(editingEmployee.id, photoFile);
    }

    const { error: updateError } = await supabase
      .from("employees")
      .update({
        ...payload,
        photo_url: nextPhotoPath,
      })
      .eq("id", editingEmployee.id);

    if (updateError) {
      throw new Error(updateError.message);
    }

    const provisionResult = await provisionEmployeeLogin(editingEmployee.id);

    setModalOpen(false);
    setEditingEmployee(null);
    await fetchEmployees();
    if (!provisionResult.ok) {
      setError(
        `Employee updated, but OTP login sync needs attention: ${provisionResult.error}`
      );
    } else {
      showSuccess(`Updated ${payload.full_name} (${payload.employee_code}).`);
    }
  };

  const handleToggleStatus = async (emp: DbEmployeeWithSignedPhoto) => {
    const nextStatus = emp.status === "Active" ? "Inactive" : "Active";
    setTogglingId(emp.id);
    setError(null);

    try {
      const supabase = createClient();
      const { error: updateError } = await supabase
        .from("employees")
        .update({ status: nextStatus })
        .eq("id", emp.id);

      if (updateError) {
        throw new Error(updateError.message);
      }

      await fetchEmployees();
      showSuccess(`${emp.full_name} marked as ${nextStatus}.`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update employee status."
      );
    } finally {
      setTogglingId(null);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return employees.filter((emp) => {
      const matchesSearch =
        !q ||
        emp.full_name.toLowerCase().includes(q) ||
        emp.employee_code.toLowerCase().includes(q) ||
        emp.phone.toLowerCase().includes(q) ||
        emp.address.toLowerCase().includes(q);
      const matchesStatus =
        statusFilter === "ALL" || emp.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [employees, search, statusFilter]);

  const activeCount = employees.filter((e) => e.status === "Active").length;
  const activeMonthlyPayroll = employees
    .filter((e) => e.status === "Active" && e.employee_type === "Salary")
    .reduce((sum, e) => sum + (e.monthly_salary ?? 0), 0);

  const columns: Column<DbEmployeeWithSignedPhoto>[] = [
    {
      key: "employee",
      header: "Employee",
      render: (emp) => {
        const initials = emp.full_name
          .split(" ")
          .map((part) => part[0])
          .join("")
          .slice(0, 2)
          .toUpperCase();

        return (
          <div className="flex items-center gap-3">
            {emp.signed_photo_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={emp.signed_photo_url}
                alt={emp.full_name}
                className="h-9 w-9 shrink-0 rounded-full border border-border object-cover"
              />
            ) : (
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-brand/30 bg-brand/15 text-xs font-bold text-violet-200">
                {initials}
              </div>
            )}
            <div>
              <p className="font-semibold text-foreground">{emp.full_name}</p>
              <p className="font-mono text-xs text-muted-foreground">
                {emp.employee_code}
              </p>
            </div>
          </div>
        );
      },
    },
    {
      key: "contact",
      header: "Contact & Address",
      render: (emp) => (
        <div className="space-y-0.5 text-xs text-muted-foreground">
          <p className="inline-flex items-center gap-1.5 text-foreground">
            <Phone className="h-3.5 w-3.5 text-violet-400" />
            {emp.phone}
          </p>
          <p className="flex items-center gap-1.5 truncate max-w-[220px]">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            <span className="truncate">{emp.address}</span>
          </p>
        </div>
      ),
    },
    {
      key: "type",
      header: "Pay Type",
      render: (emp) => (
        <Badge variant={emp.employee_type === "Salary" ? "purple" : "info"}>
          {emp.employee_type}
        </Badge>
      ),
    },
    {
      key: "rate",
      header: "Pay Rate",
      align: "right",
      render: (emp) => (
        <span className="font-semibold text-foreground">
          {emp.employee_type === "Salary"
            ? `${formatINR(emp.monthly_salary ?? 0)} / mo`
            : `${formatINR(emp.daily_wage ?? 0)} / day`}
        </span>
      ),
    },
    {
      key: "joined",
      header: "Joined",
      render: (emp) => (
        <span className="font-mono text-xs text-muted-foreground">
          {emp.joining_date}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      align: "center",
      render: (emp) => (
        <div className="flex flex-col items-start gap-1">
          <Badge variant={emp.status === "Active" ? "success" : "default"}>
            {emp.status}
          </Badge>
          <Badge variant={emp.profile_id ? "purple" : "warning"}>
            {emp.profile_id ? "OTP Ready" : "OTP Not Linked"}
          </Badge>
        </div>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (emp) => (
        <div className="inline-flex items-center gap-1.5">
          {!emp.profile_id && (
            <Button
              variant="secondary"
              size="sm"
              disabled={provisioningId === emp.id}
              onClick={() => void handleManualProvision(emp)}
            >
              {provisioningId === emp.id ? "Linking..." : "Provision OTP"}
            </Button>
          )}
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setModalMode("edit");
              setEditingEmployee(emp);
              setModalOpen(true);
            }}
          >
            <Pencil className="h-3.5 w-3.5" />
            Edit
          </Button>
          <Button
            variant="ghost"
            size="sm"
            disabled={togglingId === emp.id}
            onClick={() => handleToggleStatus(emp)}
          >
            <Power className="h-3.5 w-3.5" />
            {emp.status === "Active" ? "Deactivate" : "Activate"}
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Employees"
        description="Manage staff profiles, Salary/Daily Wage rates, joining dates, photos, and active status."
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void fetchEmployees()}
              disabled={loading}
            >
              <RefreshCw
                className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
              />
              Refresh
            </Button>
            <Button
              size="sm"
              onClick={() => {
                setModalMode("create");
                setEditingEmployee(null);
                setModalOpen(true);
              }}
            >
              <UserPlus className="h-4 w-4" />
              Add Staff Member
            </Button>
          </>
        }
      />

      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-sm text-rose-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      {successMessage && (
        <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-sm text-emerald-200">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
          <span>{successMessage}</span>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Total Roster"
          value={employees.length}
          subtitle="Registered staff records"
          icon={Users}
          tone="purple"
        />
        <StatCard
          label="Active Staff"
          value={activeCount}
          subtitle={`${employees.length - activeCount} inactive`}
          icon={Users}
          tone="emerald"
        />
        <StatCard
          label="Active Monthly Salaries"
          value={formatINR(activeMonthlyPayroll)}
          subtitle="Salaried staff base total"
          icon={Users}
          tone="sky"
        />
      </div>

      <SearchFilterBar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search by name, code, phone, or address..."
        filterValue={statusFilter}
        onFilterChange={setStatusFilter}
        filterOptions={[
          { label: "All", value: "ALL" },
          { label: "Active", value: "Active" },
          { label: "Inactive", value: "Inactive" },
        ]}
      />

      {loading ? (
        <div className="flex items-center justify-center rounded-xl border border-border bg-surface/95 py-16 text-sm text-muted-foreground">
          Loading employees from Supabase...
        </div>
      ) : (
        <DataTable
          columns={columns}
          data={filtered}
          keyExtractor={(emp) => emp.id}
          emptyMessage={
            employees.length === 0
              ? "No employees found in Supabase yet. Click 'Add Staff Member' to create your first record."
              : "No employees match your search or filter."
          }
        />
      )}

      {modalOpen && (
        <EmployeeFormModal
          key={`${modalMode}-${editingEmployee?.id ?? "new"}`}
          open={modalOpen}
          mode={modalMode}
          initialEmployee={editingEmployee}
          onClose={() => {
            setModalOpen(false);
            setEditingEmployee(null);
          }}
          onSubmit={handleModalSubmit}
        />
      )}
    </div>
  );
}
