<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AdvancePayment;
use App\Models\AdvanceRecovery;
use App\Models\Employee;
use App\Models\Notification;
use App\Models\SalaryPayment;
use App\Models\SalaryTransaction;
use App\Services\PayrollSyncService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class FinanceController extends Controller
{
    public function __construct(private readonly PayrollSyncService $payrollSync) {}

    public function advancesIndex(Request $request): JsonResponse
    {
        $query = AdvancePayment::with(['employee:id,profile_id,full_name', 'recoveries'])
            ->orderByDesc('advance_date')
            ->orderByDesc('created_at');

        if ($request->user()->app_role !== 'admin') {
            $empId = Employee::where('profile_id', $request->user()->id)->value('id');
            $query->where('employee_id', $empId);
        }

        return response()->json(['advances' => $query->get()]);
    }

    public function employeeSubmitAdvance(Request $request): JsonResponse
    {
        $emp = Employee::where('profile_id', $request->user()->id)->firstOrFail();
        $validated = $request->validate([
            'requested_amount' => ['required', 'numeric', 'min:1'],
            'reason' => ['required', 'string'],
            'advance_date' => ['nullable', 'date'],
        ]);

        $adv = AdvancePayment::create([
            'employee_id' => $emp->id,
            'requested_amount' => $validated['requested_amount'],
            'advance_date' => $validated['advance_date'] ?? Carbon::now('Asia/Kolkata')->toDateString(),
            'reason' => trim($validated['reason']),
            'entry_source' => 'Employee Request',
            'status' => 'Pending',
            'created_by' => $request->user()->id,
        ]);

        return response()->json(['advance' => $adv], 201);
    }

    public function adminDirectAdvance(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'employee_id' => ['required', 'uuid', 'exists:employees,id'],
            'approved_amount' => ['required', 'numeric', 'min:1'],
            'advance_date' => ['required', 'date'],
            'reason' => ['required', 'string'],
            'admin_remarks' => ['nullable', 'string'],
        ]);

        $adv = AdvancePayment::create([
            'employee_id' => $validated['employee_id'],
            'requested_amount' => $validated['approved_amount'],
            'approved_amount' => $validated['approved_amount'],
            'recovered_amount' => 0,
            'advance_date' => $validated['advance_date'],
            'reason' => trim($validated['reason']),
            'entry_source' => 'Admin Direct',
            'status' => 'Approved',
            'approved_by' => $request->user()->id,
            'approved_at' => now(),
            'admin_remarks' => $validated['admin_remarks'] ?? null,
            'created_by' => $request->user()->id,
        ]);

        $this->payrollSync->syncEmployeeMonthlySalary($adv->employee_id, $validated['advance_date'], $request->user()->id);

        return response()->json(['advance' => $adv->load('employee:id,profile_id,full_name')], 201);
    }

    public function adminReviewAdvance(Request $request, string $id): JsonResponse
    {
        $adv = AdvancePayment::with('employee:id,profile_id,full_name')->findOrFail($id);
        $validated = $request->validate([
            'decision' => ['required', 'in:Approved,Rejected'],
            'approved_amount' => ['nullable', 'numeric', 'min:1'],
            'admin_remarks' => ['nullable', 'string'],
        ]);

        $adv->update([
            'status' => $validated['decision'],
            'approved_amount' => $validated['decision'] === 'Approved'
                ? ($validated['approved_amount'] ?? $adv->requested_amount)
                : null,
            'approved_by' => $request->user()->id,
            'approved_at' => now(),
            'admin_remarks' => $validated['admin_remarks'] ?? null,
        ]);

        $this->payrollSync->syncEmployeeMonthlySalary($adv->employee_id, $adv->advance_date->toDateString(), $request->user()->id);

        if ($adv->employee?->profile_id) {
            Notification::create([
                'recipient_profile_id' => $adv->employee->profile_id,
                'title' => "Advance {$validated['decision']}",
                'message' => $validated['decision'] === 'Approved'
                    ? "Your advance request for ₹{$adv->approved_amount} was approved."
                    : 'Your advance request was rejected.',
                'type' => 'advance_decision',
                'related_entity_type' => 'advance_payment',
                'related_entity_id' => $adv->id,
            ]);
        }

        return response()->json(['advance' => $adv->fresh()]);
    }

    public function adminRecordRecovery(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'recovered_amount' => ['required', 'numeric', 'min:0.01'],
            'recovery_date' => ['required', 'date'],
            'salary_payment_id' => ['nullable', 'uuid', 'exists:salary_payments,id'],
            'notes' => ['nullable', 'string'],
        ]);

        $adv = DB::transaction(function () use ($id, $validated, $request) {
            $adv = AdvancePayment::lockForUpdate()->findOrFail($id);
            $approved = (float) ($adv->approved_amount ?? $adv->requested_amount);
            $remaining = max(0.0, $approved - (float) $adv->recovered_amount);

            if ((float) $validated['recovered_amount'] > $remaining + 0.001) {
                abort(422, "Recovery exceeds remaining advance balance (₹{$remaining}).");
            }

            AdvanceRecovery::create([
                'advance_id' => $adv->id,
                'employee_id' => $adv->employee_id,
                'salary_payment_id' => $validated['salary_payment_id'] ?? null,
                'recovered_amount' => $validated['recovered_amount'],
                'recovery_date' => $validated['recovery_date'],
                'notes' => $validated['notes'] ?? null,
                'recorded_by' => $request->user()->id,
            ]);

            $newRecovered = (float) $adv->recovered_amount + (float) $validated['recovered_amount'];
            $adv->update([
                'recovered_amount' => $newRecovered,
                'status' => $newRecovered >= $approved ? 'Settled' : 'Partially Recovered',
            ]);

            return $adv->fresh()->load('recoveries');
        });

        $this->payrollSync->syncEmployeeMonthlySalary($adv->employee_id, $validated['recovery_date'], $request->user()->id);

        return response()->json(['advance' => $adv]);
    }

    public function salariesIndex(Request $request): JsonResponse
    {
        $query = SalaryPayment::with(['employee:id,profile_id,full_name,employee_type', 'transactions'])
            ->orderByDesc('salary_month')
            ->orderByDesc('created_at');

        if ($request->user()->app_role !== 'admin') {
            $empId = Employee::where('profile_id', $request->user()->id)->value('id');
            $query->where('employee_id', $empId);
        }

        return response()->json(['salaries' => $query->get()]);
    }

    public function adminStoreSalary(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'employee_id' => ['required', 'uuid', 'exists:employees,id'],
            'salary_month' => ['required', 'date'],
            'employee_type_snapshot' => ['required', 'in:Salary,Daily Wages'],
            'base_rate_snapshot' => ['required', 'numeric', 'min:0'],
            'working_days' => ['required', 'numeric', 'min:0'],
            'daily_earnings_total' => ['nullable', 'numeric', 'min:0'],
            'night_duty_payment' => ['nullable', 'numeric', 'min:0'],
            'petrol_allowance' => ['nullable', 'numeric', 'min:0'],
            'approved_expenses_total' => ['nullable', 'numeric', 'min:0'],
            'advance_deduction' => ['nullable', 'numeric', 'min:0'],
            'fine_deduction' => ['nullable', 'numeric', 'min:0'],
            'final_salary' => ['required', 'numeric', 'min:0'],
            'remarks' => ['nullable', 'string'],
        ]);

        $monthDate = Carbon::parse($validated['salary_month'])->startOfMonth()->toDateString();
        if (SalaryPayment::where('employee_id', $validated['employee_id'])->whereDate('salary_month', $monthDate)->exists()) {
            return response()->json(['message' => 'A salary record for this employee and month already exists.'], 422);
        }

        $salary = SalaryPayment::create([
            ...$validated,
            'salary_month' => $monthDate,
            'daily_earnings_total' => $validated['daily_earnings_total'] ?? 0,
            'night_duty_payment' => $validated['night_duty_payment'] ?? 0,
            'petrol_allowance' => $validated['petrol_allowance'] ?? 0,
            'approved_expenses_total' => $validated['approved_expenses_total'] ?? 0,
            'advance_deduction' => $validated['advance_deduction'] ?? 0,
            'fine_deduction' => $validated['fine_deduction'] ?? 0,
            'paid_amount' => 0,
            'pending_amount' => $validated['final_salary'],
            'status' => 'Pending',
            'processed_by' => $request->user()->id,
        ]);

        return response()->json(['salary' => $salary->load(['employee:id,profile_id,full_name', 'transactions'])], 201);
    }

    public function adminUpdateSalary(Request $request, string $id): JsonResponse
    {
        $salary = SalaryPayment::findOrFail($id);
        $validated = $request->validate([
            'working_days' => ['sometimes', 'numeric', 'min:0'],
            'daily_earnings_total' => ['nullable', 'numeric', 'min:0'],
            'night_duty_payment' => ['nullable', 'numeric', 'min:0'],
            'petrol_allowance' => ['nullable', 'numeric', 'min:0'],
            'approved_expenses_total' => ['nullable', 'numeric', 'min:0'],
            'advance_deduction' => ['nullable', 'numeric', 'min:0'],
            'fine_deduction' => ['nullable', 'numeric', 'min:0'],
            'final_salary' => ['required', 'numeric', 'min:0'],
            'remarks' => ['nullable', 'string'],
        ]);

        if ((float) $validated['final_salary'] < (float) $salary->paid_amount) {
            return response()->json(['message' => 'Final salary cannot be less than already paid amount.'], 422);
        }

        $pending = (float) $validated['final_salary'] - (float) $salary->paid_amount;
        $status = $pending <= 0 && $validated['final_salary'] > 0
            ? 'Paid'
            : ((float) $salary->paid_amount > 0 ? 'Partial' : 'Pending');

        $salary->update([
            ...$validated,
            'pending_amount' => $pending,
            'status' => $status,
        ]);

        return response()->json(['salary' => $salary->fresh()->load(['employee:id,profile_id,full_name', 'transactions'])]);
    }

    public function adminRecordTransaction(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'amount' => ['required', 'numeric', 'min:0.01'],
            'payment_date' => ['required', 'date'],
            'payment_mode' => ['required', 'in:Cash,UPI'],
            'reference_note' => ['nullable', 'string'],
        ]);

        $salary = DB::transaction(function () use ($id, $validated, $request) {
            $sal = SalaryPayment::with('employee:id,profile_id,full_name')->lockForUpdate()->findOrFail($id);

            $newPaid = (float) $sal->paid_amount + (float) $validated['amount'];
            if ($newPaid > (float) $sal->final_salary + 0.001) {
                abort(422, 'Overpayment blocked: transaction exceeds final salary.');
            }

            SalaryTransaction::create([
                'salary_payment_id' => $sal->id,
                'employee_id' => $sal->employee_id,
                'amount' => $validated['amount'],
                'payment_date' => $validated['payment_date'],
                'payment_mode' => $validated['payment_mode'],
                'reference_note' => $validated['reference_note'] ?? null,
                'recorded_by' => $request->user()->id,
            ]);

            $pending = (float) $sal->final_salary - $newPaid;
            $sal->update([
                'paid_amount' => $newPaid,
                'pending_amount' => $pending,
                'status' => $pending <= 0 ? 'Paid' : 'Partial',
            ]);

            if ($sal->employee?->profile_id) {
                Notification::create([
                    'recipient_profile_id' => $sal->employee->profile_id,
                    'title' => 'Salary Payment Recorded',
                    'message' => "Paid ₹{$validated['amount']} via {$validated['payment_mode']} on {$validated['payment_date']}.",
                    'type' => 'salary_payment',
                    'related_entity_type' => 'salary_payment',
                    'related_entity_id' => $sal->id,
                ]);
            }

            return $sal->fresh()->load(['employee:id,profile_id,full_name', 'transactions']);
        });

        return response()->json(['salary' => $salary]);
    }
}
