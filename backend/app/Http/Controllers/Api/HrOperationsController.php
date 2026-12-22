<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AppSetting;
use App\Models\DailyBookEntry;
use App\Models\Employee;
use App\Models\EmployeeExpense;
use App\Models\LeaveRequest;
use App\Models\MonthlyLeaveBalance;
use App\Models\Notification;
use App\Models\PetrolAllowance;
use App\Models\UniformFine;
use App\Services\PayrollSyncService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class HrOperationsController extends Controller
{
    public function __construct(private readonly PayrollSyncService $payrollSync) {}

    public function leavesIndex(Request $request): JsonResponse
    {
        $query = LeaveRequest::with('employee:id,profile_id,full_name')->orderByDesc('created_at');
        $balancesQuery = MonthlyLeaveBalance::with('employee:id,full_name')->orderByDesc('leave_month');

        if ($request->user()->app_role !== 'admin') {
            $empId = Employee::where('profile_id', $request->user()->id)->value('id');
            $query->where('employee_id', $empId);
            $balancesQuery->where('employee_id', $empId);
        }

        return response()->json([
            'leaves' => $query->get(),
            'balances' => $balancesQuery->get(),
        ]);
    }

    public function employeeSubmitLeave(Request $request): JsonResponse
    {
        $emp = Employee::where('profile_id', $request->user()->id)->firstOrFail();
        $validated = $request->validate([
            'leave_type' => ['required', 'in:Paid,Casual,Sick,Emergency'],
            'from_date' => ['required', 'date'],
            'to_date' => ['required', 'date', 'after_or_equal:from_date'],
            'reason' => ['required', 'string'],
        ]);

        $days = Carbon::parse($validated['from_date'])->diffInDays(Carbon::parse($validated['to_date'])) + 1;
        $isPeak = (bool) (AppSetting::where('singleton_key', true)->value('is_peak_season') ?? true);

        $leave = LeaveRequest::create([
            'employee_id' => $emp->id,
            'leave_type' => $validated['leave_type'],
            'from_date' => $validated['from_date'],
            'to_date' => $validated['to_date'],
            'days_count' => $days,
            'is_paid_leave' => false,
            'notified_owner_by_phone' => false,
            'is_event_day_conflict' => false,
            'is_peak_season' => $isPeak,
            'reason' => trim($validated['reason']),
            'status' => 'Pending',
        ]);

        return response()->json(['leave' => $leave], 201);
    }

    public function adminReviewLeave(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'decision' => ['required', 'in:Approved,Rejected'],
            'is_paid_leave' => ['nullable', 'boolean'],
            'notified_owner_by_phone' => ['nullable', 'boolean'],
            'admin_remarks' => ['nullable', 'string'],
        ]);

        $leave = DB::transaction(function () use ($id, $validated, $request) {
            $leave = LeaveRequest::with('employee:id,profile_id,full_name')->lockForUpdate()->findOrFail($id);
            $isPaid = $validated['decision'] === 'Approved' && (bool) ($validated['is_paid_leave'] ?? false);

            if ($isPaid) {
                $month = Carbon::parse($leave->from_date)->startOfMonth()->toDateString();
                $balance = MonthlyLeaveBalance::firstOrCreate(
                    ['employee_id' => $leave->employee_id, 'leave_month' => $month],
                    ['allocated_paid_leaves' => 3, 'used_paid_leaves' => 0, 'expired_leaves' => 0]
                );

                $remaining = max(0, $balance->allocated_paid_leaves - $balance->used_paid_leaves);
                if ($leave->days_count > $remaining) {
                    abort(422, "Only {$remaining} paid leave(s) remaining this month (max 3/month, no carry-forward).");
                }
                $balance->increment('used_paid_leaves', (int) ceil($leave->days_count));
            }

            $leave->update([
                'status' => $validated['decision'],
                'is_paid_leave' => $isPaid,
                'notified_owner_by_phone' => (bool) ($validated['notified_owner_by_phone'] ?? $leave->notified_owner_by_phone),
                'reviewed_by' => $request->user()->id,
                'reviewed_at' => now(),
                'admin_remarks' => $validated['admin_remarks'] ?? null,
            ]);

            if ($leave->employee?->profile_id) {
                Notification::create([
                    'recipient_profile_id' => $leave->employee->profile_id,
                    'title' => "Leave Request {$validated['decision']}",
                    'message' => "Your {$leave->leave_type} leave ({$leave->from_date->toDateString()} to {$leave->to_date->toDateString()}) was {$validated['decision']}.",
                    'type' => 'leave_decision',
                    'related_entity_type' => 'leave_request',
                    'related_entity_id' => $leave->id,
                ]);
            }

            return $leave->fresh();
        });

        return response()->json(['leave' => $leave]);
    }

    public function petrolIndex(Request $request): JsonResponse
    {
        $query = PetrolAllowance::with('employee:id,full_name')->orderByDesc('allowance_date');
        if ($request->user()->app_role !== 'admin') {
            $empId = Employee::where('profile_id', $request->user()->id)->value('id');
            $query->where('employee_id', $empId);
        }
        return response()->json(['records' => $query->get()]);
    }

    public function adminStorePetrol(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'employee_id' => ['required', 'uuid', 'exists:employees,id'],
            'allowance_date' => ['required', 'date'],
            'brought_bike' => ['required', 'boolean'],
            'is_qualifying_day' => ['required', 'boolean'],
            'notes' => ['nullable', 'string'],
        ]);

        if (PetrolAllowance::where('employee_id', $validated['employee_id'])
            ->whereDate('allowance_date', $validated['allowance_date'])
            ->exists()) {
            return response()->json(['message' => 'Petrol allowance already recorded for this employee on this date.'], 422);
        }

        $amount = ($validated['brought_bike'] && $validated['is_qualifying_day']) ? 40.00 : 0.00;
        $record = PetrolAllowance::create([
            ...$validated,
            'amount' => $amount,
            'managed_by' => $request->user()->id,
        ]);

        $this->payrollSync->syncEmployeeMonthlySalary($record->employee_id, $validated['allowance_date'], $request->user()->id);

        return response()->json(['record' => $record->load('employee:id,full_name')], 201);
    }

    public function finesIndex(Request $request): JsonResponse
    {
        $query = UniformFine::with('employee:id,full_name')->orderByDesc('fine_date');
        if ($request->user()->app_role !== 'admin') {
            $empId = Employee::where('profile_id', $request->user()->id)->value('id');
            $query->where('employee_id', $empId);
        }
        return response()->json(['fines' => $query->get()]);
    }

    public function adminStoreFine(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'employee_id' => ['required', 'uuid', 'exists:employees,id'],
            'fine_date' => ['required', 'date'],
            'remarks' => ['nullable', 'string'],
        ]);

        $fine = UniformFine::create([
            ...$validated,
            'amount' => 100.00,
            'status' => 'Pending',
            'issued_by' => $request->user()->id,
        ]);

        $this->payrollSync->syncEmployeeMonthlySalary($fine->employee_id, $validated['fine_date'], $request->user()->id);

        return response()->json(['fine' => $fine->load('employee:id,full_name')], 201);
    }

    public function adminUpdateFineStatus(Request $request, string $id): JsonResponse
    {
        $fine = UniformFine::findOrFail($id);
        $validated = $request->validate(['status' => ['required', 'in:Pending,Deducted,Waived']]);
        $fine->update(['status' => $validated['status']]);
        $this->payrollSync->syncEmployeeMonthlySalary($fine->employee_id, $fine->fine_date->toDateString(), $request->user()->id);
        return response()->json(['fine' => $fine->fresh()]);
    }

    public function expensesIndex(Request $request): JsonResponse
    {
        $query = EmployeeExpense::with('employee:id,profile_id,full_name')->orderByDesc('expense_date')->orderByDesc('created_at');
        if ($request->user()->app_role !== 'admin') {
            $empId = Employee::where('profile_id', $request->user()->id)->value('id');
            $query->where('employee_id', $empId);
        }
        return response()->json(['expenses' => $query->get()]);
    }

    public function employeeSubmitExpense(Request $request): JsonResponse
    {
        $emp = Employee::where('profile_id', $request->user()->id)->firstOrFail();
        $validated = $request->validate([
            'expense_date' => ['required', 'date'],
            'amount' => ['required', 'numeric', 'min:1'],
            'description' => ['required', 'string'],
            'receipt' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp,pdf', 'max:5120'],
        ]);

        $receiptUrl = null;
        if ($request->hasFile('receipt')) {
            $path = $request->file('receipt')->store("receipts/expenses/{$emp->id}", 'public');
            $receiptUrl = Storage::url($path);
        }

        $expense = EmployeeExpense::create([
            'employee_id' => $emp->id,
            'expense_date' => $validated['expense_date'],
            'amount' => $validated['amount'],
            'description' => trim($validated['description']),
            'receipt_url' => $receiptUrl,
            'status' => 'Pending',
        ]);

        return response()->json(['expense' => $expense], 201);
    }

    public function adminReviewExpense(Request $request, string $id): JsonResponse
    {
        $expense = EmployeeExpense::with('employee:id,profile_id,full_name')->findOrFail($id);
        $validated = $request->validate([
            'status' => ['required', 'in:Approved,Rejected'],
            'admin_remarks' => ['nullable', 'string'],
        ]);

        $expense->update([
            'status' => $validated['status'],
            'reviewed_by' => $request->user()->id,
            'reviewed_at' => now(),
            'admin_remarks' => $validated['admin_remarks'] ?? null,
        ]);

        $this->payrollSync->syncEmployeeMonthlySalary($expense->employee_id, $expense->expense_date->toDateString(), $request->user()->id);

        if ($expense->employee?->profile_id) {
            Notification::create([
                'recipient_profile_id' => $expense->employee->profile_id,
                'title' => "Expense {$validated['status']}",
                'message' => "Your expense of ₹{$expense->amount} ({$expense->description}) was {$validated['status']}.",
                'type' => 'expense_decision',
                'related_entity_type' => 'employee_expense',
                'related_entity_id' => $expense->id,
            ]);
        }

        return response()->json(['expense' => $expense->fresh()]);
    }

    public function dailyBookIndex(Request $request): JsonResponse
    {
        $month = $request->query('month', Carbon::now('Asia/Kolkata')->format('Y-m'));
        $start = Carbon::parse("{$month}-01")->startOfMonth()->toDateString();
        $end = Carbon::parse("{$month}-01")->endOfMonth()->toDateString();

        $entries = DailyBookEntry::whereBetween('entry_date', [$start, $end])
            ->orderByDesc('entry_date')
            ->orderByDesc('created_at')
            ->get();

        return response()->json(['entries' => $entries]);
    }

    public function adminStoreDailyBook(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'entry_date' => ['required', 'date'],
            'entry_type' => ['required', 'in:Income,Expense'],
            'payment_direction' => ['required', 'in:Received,Given'],
            'category' => ['required', 'string', 'max:255'],
            'amount' => ['required', 'numeric', 'min:0.01'],
            'payment_mode' => ['required', 'in:Cash,UPI,Bank'],
            'description' => ['nullable', 'string'],
            'receipt' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp,pdf', 'max:5120'],
        ]);

        $receiptUrl = null;
        if ($request->hasFile('receipt')) {
            $path = $request->file('receipt')->store('receipts/daily-book', 'public');
            $receiptUrl = Storage::url($path);
        }

        $entry = DailyBookEntry::create([
            ...$validated,
            'receipt_url' => $receiptUrl,
            'recorded_by' => $request->user()->id,
        ]);

        return response()->json(['entry' => $entry], 201);
    }

    public function adminDeleteDailyBook(string $id): JsonResponse
    {
        DailyBookEntry::findOrFail($id)->delete();
        return response()->json(['message' => 'Daily book entry deleted.']);
    }
}
