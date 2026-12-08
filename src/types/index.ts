export type StaffRole =
  | "dj"
  | "sound_engineer"
  | "lighting_tech"
  | "helper"
  | "manager";

export type EmploymentStatus = "active" | "inactive" | "on_leave";

export interface BaseEntity {
  id: string;
  createdAt: string;
  updatedAt: string;
}
