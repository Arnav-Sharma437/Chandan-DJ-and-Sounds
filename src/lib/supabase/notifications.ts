import { createClient } from "./client";
import type { DbNotificationType } from "@/types/operations";

interface CreateNotificationParams {
  recipientProfileIds: Array<string | null | undefined>;
  title: string;
  message: string;
  type: DbNotificationType;
  entityType?: string;
  entityId?: string;
}

export async function createNotifications({
  recipientProfileIds,
  title,
  message,
  type,
  entityType,
  entityId,
}: CreateNotificationParams): Promise<void> {
  const uniqueIds = Array.from(
    new Set(recipientProfileIds.filter((id): id is string => Boolean(id)))
  );
  if (uniqueIds.length === 0) return;

  const supabase = createClient();
  const rows = uniqueIds.map((id) => ({
    recipient_profile_id: id,
    title,
    message,
    type,
    related_entity_type: entityType ?? null,
    related_entity_id: entityId ?? null,
  }));

  const { error } = await supabase.from("notifications").insert(rows);
  if (error) {
    console.warn("Notification insert failed:", error.message);
  }
}

export function getNotificationRoute(type: DbNotificationType): string {
  switch (type) {
    case "booking_assignment":
    case "booking_update":
      return "/bookings";
    case "leave_decision":
      return "/leave-management";
    case "salary_payment":
      return "/salary-payments";
    case "advance_decision":
      return "/advance-payments";
    case "rules_update":
      return "/rules-regulations";
    case "task_assignment":
      return "/off-season-tasks";
    case "expense_decision":
      return "/expenses";
  }
}
