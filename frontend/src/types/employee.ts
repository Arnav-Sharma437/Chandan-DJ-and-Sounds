export type DbEmployeeType = "Salary" | "Daily Wages";
export type DbEmploymentStatus = "Active" | "Inactive";

export interface DbEmployee {
  id: string;
  profile_id: string | null;
  employee_code: string;
  full_name: string;
  photo_url: string | null;
  phone: string;
  address: string;
  employee_type: DbEmployeeType;
  monthly_salary: number | null;
  daily_wage: number | null;
  non_operational_daily_wage: number | null;
  joining_date: string;
  status: DbEmploymentStatus;
  created_at: string;
  updated_at: string;
}

export interface DbEmployeeWithSignedPhoto extends DbEmployee {
  signed_photo_url: string | null;
}

export interface EmployeeFormValues {
  employee_code: string;
  full_name: string;
  phone: string;
  address: string;
  employee_type: DbEmployeeType;
  monthly_salary: string;
  daily_wage: string;
  non_operational_daily_wage: string;
  joining_date: string;
  status: DbEmploymentStatus;
  login_pin?: string;
}
