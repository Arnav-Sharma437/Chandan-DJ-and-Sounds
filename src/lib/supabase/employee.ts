import { createClient } from "./client";
import type { DbEmployeeWithSignedPhoto } from "@/types/employee";
import type { DbNotificationType, DbRuleAcceptance } from "@/types/operations";

export interface EmployeePortalContext {
  userId: string;
  email: string;
  employee: DbEmployeeWithSignedPhoto;
  currentRulesVersion: number;
  latestAcceptance: DbRuleAcceptance | null;
  hasAcceptedLatestRules: boolean;
  unreadNotificationCount: number;
}

/**
 * Resolves the currently authenticated employee from `auth.uid()` -> `employees.profile_id`.
 * Never trusts client-supplied employee IDs.
 */
export async function fetchEmployeePortalContext(): Promise<EmployeePortalContext> {
  const supabase = createClient();
  const {
    data: initialUserData,
    error: authError,
  } = await supabase.auth.getUser();
  let user = initialUserData.user;

  if (authError || !user) {
    const { data: refreshed } = await supabase.auth.refreshSession();
    user = refreshed.user ?? null;
    if (!user) {
      const { data: sessionData } = await supabase.auth.getSession();
      user = sessionData.session?.user ?? null;
    }
  }

  if (!user) {
    throw new Error("Session expired. Please sign in again.");
  }

  const { data: employeeRow, error: empError } = await supabase
    .from("employees")
    .select("*")
    .eq("profile_id", user.id)
    .maybeSingle();

  if (empError || !employeeRow) {
    throw new Error(
      empError?.message ?? "No employee record linked to this account."
    );
  }

  let signedPhotoUrl: string | null = null;
  if (employeeRow.photo_url) {
    const { data: signed } = await supabase.storage
      .from("employee-photos")
      .createSignedUrl(employeeRow.photo_url, 3600);
    signedPhotoUrl = signed?.signedUrl ?? null;
  }

  const [settingsRes, acceptancesRes, notifRes] = await Promise.all([
    supabase
      .from("app_settings")
      .select("current_rules_version")
      .eq("singleton_key", true)
      .maybeSingle(),
    supabase
      .from("rule_acceptances")
      .select("id, employee_id, rule_version, digital_signature, accepted_at")
      .eq("employee_id", employeeRow.id)
      .order("rule_version", { ascending: false }),
    supabase
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("recipient_profile_id", user.id)
      .eq("is_read", false),
  ]);

  const currentRulesVersion = settingsRes.data?.current_rules_version ?? 1;
  const acceptances = (acceptancesRes.data ?? []) as Array<{
    id: string;
    employee_id: string;
    rule_version: number;
    digital_signature: string;
    accepted_at: string;
  }>;

  const latestMatching =
    acceptances.find((a) => a.rule_version === currentRulesVersion) ?? null;

  return {
    userId: user.id,
    email: user.email ?? "",
    employee: {
      ...employeeRow,
      signed_photo_url: signedPhotoUrl,
    },
    currentRulesVersion,
    latestAcceptance: latestMatching
      ? {
          ...latestMatching,
          employee: {
            id: employeeRow.id,
            employee_code: employeeRow.employee_code,
            full_name: employeeRow.full_name,
          },
        }
      : null,
    hasAcceptedLatestRules: Boolean(latestMatching),
    unreadNotificationCount: notifRes.count ?? 0,
  };
}

export function getEmployeeNotificationRoute(type: DbNotificationType): string {
  switch (type) {
    case "booking_assignment":
    case "booking_update":
      return "/employee/bookings";
    case "leave_decision":
      return "/employee/leaves";
    case "salary_payment":
      return "/employee/salary";
    case "advance_decision":
      return "/employee/advances";
    case "rules_update":
      return "/employee/rules";
    case "task_assignment":
      return "/employee/tasks";
    case "expense_decision":
      return "/employee/expenses";
  }
}
