export type DbBookingStatus =
  | "Confirmed"
  | "Crew Pending"
  | "In Progress"
  | "Completed"
  | "Cancelled";

export interface DbBooking {
  id: string;
  booking_code: string;
  event_title: string;
  client_name: string;
  client_phone: string;
  venue: string;
  event_date: string;
  start_time: string;
  end_time: string;
  package_type: string;
  amount: number;
  required_crew: number;
  status: DbBookingStatus;
  items_to_carry: string | null;
  notes: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface BookingAssignedEmployee {
  id: string;
  booking_id: string;
  employee_id: string;
  assigned_by: string;
  assigned_at: string;
  employee: {
    id: string;
    profile_id: string | null;
    employee_code: string;
    full_name: string;
    phone: string;
    status: "Active" | "Inactive";
  } | null;
}

export interface DbBookingWithAssignments extends DbBooking {
  booking_assignments: BookingAssignedEmployee[];
}

export interface BookingFormValues {
  booking_code: string;
  event_title: string;
  client_name: string;
  client_phone: string;
  venue: string;
  event_date: string;
  start_time: string;
  end_time: string;
  package_type: string;
  amount: string;
  required_crew: string;
  status: DbBookingStatus;
  items_to_carry: string;
  notes: string;
}

/**
 * Matches the exact columns returned by the secure RPC `public.get_my_assigned_bookings()`.
 * Never includes client_name, client_phone, amount, package_type, event_title, or notes.
 */
export interface EmployeeSafeAssignedBooking {
  assignment_id: string;
  booking_id: string;
  event_date: string;
  venue: string;
  start_time: string;
  end_time: string;
  items_to_carry: string | null;
  assigned_at: string;
}
