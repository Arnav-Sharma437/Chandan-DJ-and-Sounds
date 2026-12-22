import type { DbAttendanceStatus, DbDutySlot, DbWorkMode } from "@/types/attendance";
import type { DbEmployeeType } from "@/types/employee";

export interface SalaryAttendanceSlice {
  status: DbAttendanceStatus;
  duty_slot: DbDutySlot;
  work_mode?: DbWorkMode;
  daily_earning?: number;
  bike_brought?: boolean;
}

export interface CentralizedSalaryInput {
  employeeType: DbEmployeeType;
  monthlySalary: number;
  dailyWage: number;
  nonOperationalDailyWage: number;
  attendance: SalaryAttendanceSlice[];
  nightDutyPayment: number;
  petrolAllowance: number;
  approvedExpenses: number;
  advanceDeduction: number;
  fineDeduction: number;
  paidAmount: number;
}

export interface CentralizedSalaryBreakdown {
  presentDays: number;
  halfDays: number;
  absentDays: number;
  workingDays: number;
  operationalDays: number;
  nonOperationalDays: number;
  bikeDays: number;
  baseEarnings: number;
  nightDutyPayment: number;
  petrolAllowance: number;
  approvedExpenses: number;
  grossEarnings: number;
  advanceDeduction: number;
  fineDeduction: number;
  totalDeductions: number;
  finalSalary: number;
  paidAmount: number;
  remainingBalance: number;
}

/**
 * Single centralized source of truth for salary & payroll calculations
 * across both Admin and Employee dashboards.
 */
export function calculateCentralizedSalary(
  input: CentralizedSalaryInput
): CentralizedSalaryBreakdown {
  let presentDays = 0;
  let halfDays = 0;
  let absentDays = 0;
  let operationalDays = 0;
  let nonOperationalDays = 0;
  let bikeDays = 0;
  let dailyEarningsTotal = 0;

  for (const rec of input.attendance) {
    const weight =
      rec.status === "Present" ? 1 : rec.status === "Half Day" ? 0.5 : 0;

    if (rec.status === "Present") presentDays += 1;
    else if (rec.status === "Half Day") halfDays += 1;
    else absentDays += 1;

    if (rec.bike_brought && weight > 0) {
      bikeDays += 1;
    }

    const mode = rec.work_mode ?? "Operational";
    if (mode === "Non-Operational") {
      nonOperationalDays += weight;
    } else {
      operationalDays += weight;
    }

    if (input.employeeType === "Daily Wages" && weight > 0) {
      if (typeof rec.daily_earning === "number" && rec.daily_earning > 0) {
        dailyEarningsTotal += rec.daily_earning;
      } else {
        const rate =
          mode === "Non-Operational"
            ? input.nonOperationalDailyWage || input.dailyWage
            : input.dailyWage;
        const slotMultiplier = rec.duty_slot === "Day + Night" ? 2 : 1;
        dailyEarningsTotal += Math.round(rate * weight * slotMultiplier * 100) / 100;
      }
    }
  }

  const workingDays = presentDays + halfDays * 0.5;
  const baseEarnings =
    input.employeeType === "Salary"
      ? Math.max(0, input.monthlySalary)
      : Math.max(0, dailyEarningsTotal);

  const nightDutyPayment = Math.max(0, input.nightDutyPayment);
  const petrolAllowance = Math.max(0, input.petrolAllowance);
  const approvedExpenses = Math.max(0, input.approvedExpenses);
  const advanceDeduction = Math.max(0, input.advanceDeduction);
  const fineDeduction = Math.max(0, input.fineDeduction);
  const paidAmount = Math.max(0, input.paidAmount);

  const grossEarnings =
    baseEarnings + nightDutyPayment + petrolAllowance + approvedExpenses;
  const totalDeductions = advanceDeduction + fineDeduction;
  const finalSalary = Math.max(0, grossEarnings - totalDeductions);
  const remainingBalance = finalSalary - paidAmount;

  return {
    presentDays,
    halfDays,
    absentDays,
    workingDays,
    operationalDays,
    nonOperationalDays,
    bikeDays,
    baseEarnings,
    nightDutyPayment,
    petrolAllowance,
    approvedExpenses,
    grossEarnings,
    advanceDeduction,
    fineDeduction,
    totalDeductions,
    finalSalary,
    paidAmount,
    remainingBalance,
  };
}
