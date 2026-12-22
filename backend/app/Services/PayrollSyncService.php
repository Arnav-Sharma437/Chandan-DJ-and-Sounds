<?php

namespace App\Services;

use App\Models\AdvancePayment;
use App\Models\AdvanceRecovery;
use App\Models\AttendanceRecord;
use App\Models\Employee;
use App\Models\EmployeeExpense;
use App\Models\PetrolAllowance;
use App\Models\SalaryPayment;
use App\Models\UniformFine;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;

class PayrollSyncService
{
    /**
     * Sync ₹40/day petrol allowance when bike_brought = true on Present / Half Day.
     */
    public function syncBikePetrolFromAttendance(AttendanceRecord $record, string $actorId): void
    {
        $date = Carbon::parse($record->attendance_date)->toDateString();

        if ($record->bike_brought && in_array($record->status, ['Present', 'Half Day'], true)) {
            PetrolAllowance::updateOrCreate(
                [
                    'employee_id' => $record->employee_id,
                    'allowance_date' => $date,
                ],
                [
                    'brought_bike' => true,
                    'is_qualifying_day' => true,
                    'amount' => 40.00,
                    'notes' => 'Auto-synced from attendance bike check-in',
                    'managed_by' => $actorId,
                ]
            );
        } else {
            PetrolAllowance::where('employee_id', $record->employee_id)
                ->whereDate('allowance_date', $date)
                ->update([
                    'brought_bike' => false,
                    'amount' => 0.00,
                ]);
        }
    }

    /**
     * Recalculate and upsert an employee's monthly salary_payments record
     * using attendance, daily earnings, petrol, approved expenses, advances, and fines.
     */
    public function syncEmployeeMonthlySalary(string $employeeId, string $dateOrMonth, ?string $actorId = null): void
    {
        DB::transaction(function () use ($employeeId, $dateOrMonth, $actorId) {
            $emp = Employee::find($employeeId);
            if (!$emp) {
                return;
            }

            $monthStart = Carbon::parse($dateOrMonth)->startOfMonth()->toDateString();
            $monthEnd = Carbon::parse($dateOrMonth)->endOfMonth()->toDateString();

            $actor = $actorId
                ?? User::where('app_role', 'admin')->value('id')
                ?? $emp->profile_id;

            $attRows = AttendanceRecord::where('employee_id', $employeeId)
                ->whereBetween('attendance_date', [$monthStart, $monthEnd])
                ->get();

            $workingDays = 0.0;
            $dailyTotal = 0.0;
            foreach ($attRows as $row) {
                if ($row->status === 'Present') {
                    $workingDays += 1.0;
                } elseif ($row->status === 'Half Day') {
                    $workingDays += 0.5;
                }
                $dailyTotal += (float) $row->daily_earning;
            }

            $petrolTotal = (float) PetrolAllowance::where('employee_id', $employeeId)
                ->whereBetween('allowance_date', [$monthStart, $monthEnd])
                ->where('brought_bike', true)
                ->where('is_qualifying_day', true)
                ->sum('amount');

            $expensesTotal = (float) EmployeeExpense::where('employee_id', $employeeId)
                ->whereBetween('expense_date', [$monthStart, $monthEnd])
                ->where('status', 'Approved')
                ->sum('amount');

            $finesTotal = (float) UniformFine::where('employee_id', $employeeId)
                ->whereBetween('fine_date', [$monthStart, $monthEnd])
                ->where('status', '!=', 'Waived')
                ->sum('amount');

            $existing = SalaryPayment::where('employee_id', $employeeId)
                ->whereDate('salary_month', $monthStart)
                ->lockForUpdate()
                ->first();

            $monthRecovered = $existing
                ? (float) AdvanceRecovery::where('salary_payment_id', $existing->id)->sum('recovered_amount')
                : 0.0;

            $outstandingAdv = (float) AdvancePayment::where('employee_id', $employeeId)
                ->whereIn('status', ['Approved', 'Partially Recovered'])
                ->get()
                ->sum(function ($ap) {
                    $approved = $ap->approved_amount ?? $ap->requested_amount;
                    return max(0.0, (float) $approved - (float) $ap->recovered_amount);
                });

            $advanceDeduction = $monthRecovered + $outstandingAdv;

            $basePay = $emp->employee_type === 'Salary'
                ? (float) ($emp->monthly_salary ?? 0)
                : $dailyTotal;

            if ($existing) {
                $final = max(
                    (float) $existing->paid_amount,
                    max(
                        0.0,
                        $basePay
                            + (float) $existing->night_duty_payment
                            + $petrolTotal
                            + $expensesTotal
                            - $advanceDeduction
                            - $finesTotal
                    )
                );
                $pending = $final - (float) $existing->paid_amount;
                $status = ($pending <= 0 && $final > 0)
                    ? 'Paid'
                    : ((float) $existing->paid_amount > 0 ? 'Partial' : 'Pending');

                $existing->update([
                    'working_days' => $workingDays,
                    'daily_earnings_total' => $emp->employee_type === 'Daily Wages' ? $dailyTotal : 0,
                    'petrol_allowance' => $petrolTotal,
                    'approved_expenses_total' => $expensesTotal,
                    'advance_deduction' => $advanceDeduction,
                    'fine_deduction' => $finesTotal,
                    'final_salary' => $final,
                    'pending_amount' => $pending,
                    'status' => $status,
                ]);
            } elseif (
                ($workingDays > 0 || $petrolTotal > 0 || $expensesTotal > 0 || $finesTotal > 0 || $advanceDeduction > 0)
                && $actor
            ) {
                $final = max(
                    0.0,
                    $basePay + $petrolTotal + $expensesTotal - $advanceDeduction - $finesTotal
                );

                SalaryPayment::create([
                    'employee_id' => $employeeId,
                    'salary_month' => $monthStart,
                    'employee_type_snapshot' => $emp->employee_type,
                    'base_rate_snapshot' => $emp->employee_type === 'Salary'
                        ? (float) ($emp->monthly_salary ?? 0)
                        : (float) ($emp->daily_wage ?? 0),
                    'working_days' => $workingDays,
                    'daily_earnings_total' => $emp->employee_type === 'Daily Wages' ? $dailyTotal : 0,
                    'petrol_allowance' => $petrolTotal,
                    'approved_expenses_total' => $expensesTotal,
                    'advance_deduction' => $advanceDeduction,
                    'fine_deduction' => $finesTotal,
                    'final_salary' => $final,
                    'paid_amount' => 0,
                    'pending_amount' => $final,
                    'status' => 'Pending',
                    'remarks' => 'Auto-calculated payroll',
                    'processed_by' => $actor,
                ]);
            }
        });
    }
}
