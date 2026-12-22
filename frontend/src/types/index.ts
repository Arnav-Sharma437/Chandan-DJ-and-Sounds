export type StaffRole =
  | "Lead DJ"
  | "Sound Engineer"
  | "Lighting Tech"
  | "Roadie / Helper"
  | "Driver"
  | "Crew Manager";

export type EmploymentStatus = "Active" | "On Leave" | "Off Duty";

export interface Employee {
  id: string;
  code: string;
  name: string;
  role: StaffRole;
  phone: string;
  baseSalary: number;
  status: EmploymentStatus;
  joinedDate: string;
  assignedGear: string;
}

export type AttendanceStatus = "Present" | "Absent" | "Half Day" | "On Event";

export interface AttendanceRecord {
  id: string;
  employeeId: string;
  employeeName: string;
  role: StaffRole;
  date: string;
  checkIn: string;
  checkOut: string;
  status: AttendanceStatus;
  site: string;
}

export type BookingStatus = "Confirmed" | "Crew Pending" | "In Progress" | "Completed";

export interface Booking {
  id: string;
  eventTitle: string;
  clientName: string;
  clientPhone: string;
  venue: string;
  eventDate: string;
  timeSlot: string;
  packageType: string;
  amount: number;
  requiredCrew: number;
  assignedCrewIds: string[];
  status: BookingStatus;
}

export type PaymentStatus = "Paid" | "Pending" | "Partial";

export interface AdvancePayment {
  id: string;
  employeeId: string;
  employeeName: string;
  role: StaffRole;
  amount: number;
  date: string;
  reason: string;
  recovered: number;
  status: "Pending Recovery" | "Partially Recovered" | "Settled";
}

export interface SalaryRecord {
  id: string;
  employeeId: string;
  employeeName: string;
  role: StaffRole;
  month: string;
  baseSalary: number;
  eventBonus: number;
  petrolAllowance: number;
  advanceDeduction: number;
  fineDeduction: number;
  netPayable: number;
  status: PaymentStatus;
}

export type LeaveStatus = "Pending" | "Approved" | "Rejected";

export interface LeaveRequest {
  id: string;
  employeeId: string;
  employeeName: string;
  role: StaffRole;
  leaveType: "Casual" | "Sick" | "Emergency";
  fromDate: string;
  toDate: string;
  days: number;
  reason: string;
  status: LeaveStatus;
}

export interface UniformFineRecord {
  id: string;
  employeeId: string;
  employeeName: string;
  itemOrViolation: string;
  category: "Uniform Issue" | "Late Arrival" | "Gear Mishandling" | "Dress Code";
  date: string;
  amount: number;
  status: "Deducted" | "Waived" | "Pending";
}

export interface PetrolAllowanceRecord {
  id: string;
  employeeId: string;
  employeeName: string;
  vehicle: string;
  route: string;
  distanceKm: number;
  amount: number;
  date: string;
  status: "Approved" | "Pending" | "Paid";
}

export interface OffSeasonTask {
  id: string;
  title: string;
  category: "Speaker Maintenance" | "Cable & Truss Check" | "Vehicle Service" | "Warehouse";
  assignedTo: string;
  dueDate: string;
  priority: "High" | "Medium" | "Low";
  status: "Completed" | "In Progress" | "Pending";
}

export interface RuleItem {
  id: string;
  title: string;
  category: "Attendance" | "Uniform & Conduct" | "Equipment Care" | "Payments";
  summary: string;
  penalty: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  time: string;
  type: "booking" | "leave" | "payment" | "alert";
  unread: boolean;
}

export interface ActivityItem {
  id: string;
  actor: string;
  action: string;
  target: string;
  time: string;
  tone: "purple" | "emerald" | "amber" | "sky";
}
