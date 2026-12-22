import type { ReactNode } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { AdminShell } from "@/components/layout/AdminShell";
import { EmployeeShell } from "@/components/layout/EmployeeShell";
import { LoginPage } from "@/pages/LoginPage";
import { AdminDashboardPage } from "@/pages/admin/AdminDashboardPage";
import { EmployeesPage } from "@/pages/admin/EmployeesPage";
import { EmployeeFullProfilePage } from "@/pages/admin/EmployeeFullProfilePage";
import { AttendancePage } from "@/pages/admin/AttendancePage";
import { BookingsPage } from "@/pages/admin/BookingsPage";
import { AssignBookingsPage } from "@/pages/admin/AssignBookingsPage";
import { AdvancePaymentsPage } from "@/pages/admin/AdvancePaymentsPage";
import { SalaryPaymentsPage } from "@/pages/admin/SalaryPaymentsPage";
import { PetrolAllowancePage } from "@/pages/admin/PetrolAllowancePage";
import { ExpensesPage } from "@/pages/admin/ExpensesPage";
import { DailyBookPage } from "@/pages/admin/DailyBookPage";
import {
  LeaveManagementPage,
  UniformFinePage,
  OffSeasonTasksPage,
  RulesRegulationsPage,
  NotificationsPage,
  SettingsPage,
  ReportsPage,
} from "@/pages/admin/HrCompliancePages";
import { EmployeeDashboardPage } from "@/pages/employee/EmployeeDashboardPage";
import { EmployeeAttendancePage } from "@/pages/employee/EmployeeAttendancePage";
import {
  EmployeeBookingsPage,
  EmployeeSalaryPage,
  EmployeeAdvancesPage,
  EmployeeExpensesPage,
  EmployeeLeavesPage,
  EmployeePetrolPage,
  EmployeeFinesPage,
  EmployeeTasksPage,
  EmployeeNotificationsPage,
  EmployeeRulesPage,
  EmployeeProfilePage,
  EmployeeReportsPage,
} from "@/pages/employee/EmployeeFinanceAndWorkPages";

function FullscreenLoader() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background text-foreground">
      <div className="flex flex-col items-center gap-3">
        <div className="h-9 w-9 animate-spin rounded-full border-2 border-accent border-t-transparent" />
        <p className="text-xs font-medium tracking-wider text-muted-foreground uppercase">
          Loading Chandan DJ &amp; Sounds…
        </p>
      </div>
    </div>
  );
}

function RequireRole({ role, children }: { role: "admin" | "employee"; children: ReactNode }) {
  const { user, loading } = useAuth();

  if (loading) {
    return <FullscreenLoader />;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (user.app_role !== role) {
    return <Navigate to={user.app_role === "admin" ? "/admin" : "/employee"} replace />;
  }

  return <>{children}</>;
}

function RootRedirect() {
  const { user, loading } = useAuth();
  if (loading) {
    return <FullscreenLoader />;
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return <Navigate to={user.app_role === "admin" ? "/admin" : "/employee"} replace />;
}

export default function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<RootRedirect />} />
          <Route path="/login" element={<LoginPage />} />

          <Route
            element={
              <RequireRole role="admin">
                <AdminShell />
              </RequireRole>
            }
          >
            <Route path="/admin" element={<AdminDashboardPage />} />
            <Route path="/employees" element={<EmployeesPage />} />
            <Route path="/employees/:id" element={<EmployeeFullProfilePage />} />
            <Route path="/attendance" element={<AttendancePage />} />
            <Route path="/bookings" element={<BookingsPage />} />
            <Route path="/assign-bookings" element={<AssignBookingsPage />} />
            <Route path="/off-season-tasks" element={<OffSeasonTasksPage />} />
            <Route path="/advance-payments" element={<AdvancePaymentsPage />} />
            <Route path="/salary-payments" element={<SalaryPaymentsPage />} />
            <Route path="/petrol-allowance" element={<PetrolAllowancePage />} />
            <Route path="/expenses" element={<ExpensesPage />} />
            <Route path="/daily-book" element={<DailyBookPage />} />
            <Route path="/leave-management" element={<LeaveManagementPage />} />
            <Route path="/uniform-fine" element={<UniformFinePage />} />
            <Route path="/rules-regulations" element={<RulesRegulationsPage />} />
            <Route path="/reports" element={<ReportsPage />} />
            <Route path="/notifications" element={<NotificationsPage />} />
            <Route path="/settings" element={<SettingsPage />} />
          </Route>

          <Route
            element={
              <RequireRole role="employee">
                <EmployeeShell />
              </RequireRole>
            }
          >
            <Route path="/employee" element={<EmployeeDashboardPage />} />
            <Route path="/employee/attendance" element={<EmployeeAttendancePage />} />
            <Route path="/employee/bookings" element={<EmployeeBookingsPage />} />
            <Route path="/employee/salary" element={<EmployeeSalaryPage />} />
            <Route path="/employee/advances" element={<EmployeeAdvancesPage />} />
            <Route path="/employee/expenses" element={<EmployeeExpensesPage />} />
            <Route path="/employee/leaves" element={<EmployeeLeavesPage />} />
            <Route path="/employee/petrol" element={<EmployeePetrolPage />} />
            <Route path="/employee/fines" element={<EmployeeFinesPage />} />
            <Route path="/employee/tasks" element={<EmployeeTasksPage />} />
            <Route path="/employee/notifications" element={<EmployeeNotificationsPage />} />
            <Route path="/employee/reports" element={<EmployeeReportsPage />} />
            <Route path="/employee/rules" element={<EmployeeRulesPage />} />
            <Route path="/employee/profile" element={<EmployeeProfilePage />} />
          </Route>

          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
