export type DbDutySlot = "Day" | "Night";
export type DbAttendanceStatus = "Present" | "Absent" | "Half Day";

export interface AttendanceEmployeeOption {
  id: string;
  employee_code: string;
  full_name: string;
  status: "Active" | "Inactive";
}

export interface AttendanceBookingOption {
  id: string;
  booking_code: string;
  event_title: string;
  venue: string;
  event_date: string;
}

export interface DbAttendanceRecord {
  id: string;
  employee_id: string;
  attendance_date: string;
  duty_slot: DbDutySlot;
  status: DbAttendanceStatus;
  check_in_time: string | null;
  check_out_time: string | null;
  booking_id: string | null;
  marked_by: string;
  corrected_by: string | null;
  corrected_at: string | null;
  remarks: string | null;
  created_at: string;
  updated_at: string;
  employee: {
    id: string;
    employee_code: string;
    full_name: string;
  } | null;
  booking: {
    id: string;
    booking_code: string;
    event_title: string;
    venue: string;
  } | null;
}

export interface AttendanceFormValues {
  employee_id: string;
  attendance_date: string;
  duty_slot: DbDutySlot;
  status: DbAttendanceStatus;
  check_in_time: string;
  check_out_time: string;
  booking_id: string;
  remarks: string;
}

export interface MonthlyAttendanceSummary {
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  presentCount: number;
  halfDayCount: number;
  absentCount: number;
  dayDuties: number;
  nightDuties: number;
  workingDays: number;
}
