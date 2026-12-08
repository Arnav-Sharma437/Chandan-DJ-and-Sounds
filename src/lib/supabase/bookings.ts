import { createClient } from "./client";
import type { EmployeeSafeAssignedBooking } from "@/types/booking";

/**
 * Employee-safe booking fetch using the SECURITY DEFINER RPC `get_my_assigned_bookings()`.
 * Returns ONLY event_date, venue, start_time, end_time, and assignment metadata.
 */
export async function fetchMyAssignedBookings(): Promise<
  EmployeeSafeAssignedBooking[]
> {
  const supabase = createClient();
  const { data, error } = await supabase.rpc("get_my_assigned_bookings");

  if (error) {
    throw new Error(error.message);
  }

  return (data ?? []) as EmployeeSafeAssignedBooking[];
}

interface BookingNotificationInput {
  recipientProfileIds: Array<string | null | undefined>;
  title: string;
  message: string;
  type: "booking_assignment" | "booking_update";
  bookingId: string;
}

/**
 * Inserts notifications into `public.notifications` for linked employee profiles
 * (and/or Admin broadcast when recipient_profile_id is null).
 */
export async function createBookingNotifications({
  recipientProfileIds,
  title,
  message,
  type,
  bookingId,
}: BookingNotificationInput): Promise<void> {
  const uniqueProfileIds = Array.from(
    new Set(recipientProfileIds.filter((id): id is string => Boolean(id)))
  );

  if (uniqueProfileIds.length === 0) {
    return;
  }

  const supabase = createClient();
  const rows = uniqueProfileIds.map((profileId) => ({
    recipient_profile_id: profileId,
    title,
    message,
    type,
    related_entity_type: "booking",
    related_entity_id: bookingId,
  }));

  const { error } = await supabase.from("notifications").insert(rows);
  if (error) {
    // Non-fatal: log quietly so booking mutations still succeed
    console.warn("Failed to insert booking notification:", error.message);
  }
}
