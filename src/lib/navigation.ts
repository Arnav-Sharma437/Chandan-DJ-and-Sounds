import type { LucideIcon } from "lucide-react";
import {
  BarChart3,
  Bell,
  BookOpen,
  CalendarCheck,
  CalendarClock,
  ClipboardCheck,
  Disc3,
  FileText,
  Fuel,
  HandCoins,
  IndianRupee,
  LayoutDashboard,
  Receipt,
  Settings,
  ShieldAlert,
  UserCheck,
  Users,
  Wrench,
} from "lucide-react";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  badge?: string;
}

export interface NavGroup {
  title: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    title: "Overview",
    items: [
      { label: "Dashboard", href: "/admin", icon: LayoutDashboard },
      { label: "Employees", href: "/employees", icon: Users },
      { label: "Attendance", href: "/attendance", icon: UserCheck },
    ],
  },
  {
    title: "Events & Dispatch",
    items: [
      { label: "Bookings", href: "/bookings", icon: CalendarClock },
      { label: "Assign Bookings", href: "/assign-bookings", icon: ClipboardCheck },
      { label: "Off-Season Tasks", href: "/off-season-tasks", icon: Wrench },
    ],
  },
  {
    title: "Payroll & Allowances",
    items: [
      { label: "Advance Payments", href: "/advance-payments", icon: HandCoins },
      { label: "Salary & Payments", href: "/salary-payments", icon: IndianRupee },
      { label: "Petrol Allowance", href: "/petrol-allowance", icon: Fuel },
      { label: "Expenses", href: "/expenses", icon: Receipt },
      { label: "Daily Book", href: "/daily-book", icon: BookOpen },
    ],
  },
  {
    title: "HR & Compliance",
    items: [
      { label: "Leave Management", href: "/leave-management", icon: CalendarCheck },
      { label: "Uniform & Fine", href: "/uniform-fine", icon: ShieldAlert },
      { label: "Rules & Regulations", href: "/rules-regulations", icon: FileText },
    ],
  },
  {
    title: "Insights & System",
    items: [
      { label: "Reports", href: "/reports", icon: BarChart3 },
      { label: "Notifications", href: "/notifications", icon: Bell },
      { label: "Settings", href: "/settings", icon: Settings },
    ],
  },
];

export const BRAND_ICON = Disc3;
