export type DbDutySlot = "Day" | "Night" | "Day + Night";
export type DbAttendanceStatus = "Present" | "Absent" | "Half Day";
export type DbWorkMode = "Operational" | "Non-Operational";

export interface AttendanceEmployeeOption {
  id: string;
  employee_code: string;
  full_name: string;
  status: "Active" | "Inactive";
  employee_type?: "Salary" | "Daily Wages";
  daily_wage?: number | null;
  non_operational_daily_wage?: number | null;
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
  work_mode: DbWorkMode;
  daily_earning: number;
  bike_brought: boolean;
  check_in_time: string | null;
  check_out_time: string | null;
  check_in_lat: number | null;
  check_in_lng: number | null;
  check_in_location_status: string | null;
  check_out_lat: number | null;
  check_out_lng: number | null;
  check_out_location_status: string | null;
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
  work_mode: DbWorkMode;
  bike_brought: boolean;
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
