import { createClient } from "./client";
import type {
  DbAdvancePayment,
  DbPaymentMode,
  DbSalaryPayment,
} from "@/types/finance";

export interface RecordSalaryTransactionInput {
  salaryPaymentId: string;
  amount: number;
  paymentDate: string;
  paymentMode: DbPaymentMode;
  referenceNote?: string;
}

/**
 * Records a full or partial salary payment strictly via the secure
 * SECURITY DEFINER RPC `public.record_salary_transaction()`.
 */
export async function recordSalaryTransactionRpc({
  salaryPaymentId,
  amount,
  paymentDate,
  paymentMode,
  referenceNote,
}: RecordSalaryTransactionInput): Promise<string> {
  const supabase = createClient();
  const { data, error } = await supabase.rpc("record_salary_transaction", {
    p_salary_payment_id: salaryPaymentId,
    p_amount: amount,
    p_payment_date: paymentDate,
    p_payment_mode: paymentMode,
    p_reference_note: referenceNote?.trim() || null,
  });

  if (error) {
    throw new Error(error.message);
  }

  return data as string;
}

interface FinanceNotificationInput {
  recipientProfileId: string | null | undefined;
  title: string;
  message: string;
  type: "salary_payment" | "advance_decision";
  entityType: "salary_payment" | "advance_payment";
  entityId: string;
}

export async function createFinanceNotification({
  recipientProfileId,
  title,
  message,
  type,
  entityType,
  entityId,
}: FinanceNotificationInput): Promise<void> {
  if (!recipientProfileId) return;

  const supabase = createClient();
  const { error } = await supabase.from("notifications").insert({
    recipient_profile_id: recipientProfileId,
    title,
    message,
    type,
    related_entity_type: entityType,
    related_entity_id: entityId,
  });

  if (error) {
    console.warn("Failed to insert finance notification:", error.message);
  }
}

/**
 * Employee self-service: submit an advance request respecting RLS constraints.
 */
export async function submitEmployeeAdvanceRequest(input: {
  employeeId: string;
  requestedAmount: number;
  advanceDate: string;
  reason: string;
}): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase.from("advance_payments").insert({
    employee_id: input.employeeId,
    entry_source: "Employee Request",
    requested_amount: input.requestedAmount,
    approved_amount: null,
    recovered_amount: 0,
    advance_date: input.advanceDate,
    reason: input.reason.trim(),
    status: "Pending",
    reviewed_by: null,
    reviewed_at: null,
  });

  if (error) {
    throw new Error(error.message);
  }
}

/**
 * Employee read-only: fetch own advances and recovery history (RLS enforced).
 */
export async function fetchMyAdvances(): Promise<DbAdvancePayment[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("advance_payments")
    .select(
      "*, employee:employees(id, profile_id, employee_code, full_name), advance_recoveries(*)"
    )
    .order("advance_date", { ascending: false });

  if (error) throw new Error(error.message);
  return (data ?? []) as DbAdvancePayment[];
}

/**
 * Employee read-only: fetch own monthly salary records and transactions (RLS enforced).
 */
export async function fetchMySalaries(): Promise<DbSalaryPayment[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("salary_payments")
    .select(
      "*, employee:employees(id, profile_id, employee_code, full_name), salary_transactions(*)"
    )
    .order("salary_month", { ascending: false });

  if (error) throw new Error(error.message);
  return (data ?? []) as DbSalaryPayment[];
}
