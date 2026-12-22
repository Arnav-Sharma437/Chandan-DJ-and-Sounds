<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AdvancePayment;
use App\Models\AttendanceRecord;
use App\Models\BookingAssignment;
use App\Models\Employee;
use App\Models\EmployeeExpense;
use App\Models\LeaveRequest;
use App\Models\MonthlyLeaveBalance;
use App\Models\PetrolAllowance;
use App\Models\SalaryPayment;
use App\Models\UniformFine;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class EmployeeController extends Controller
{
    public function index(): JsonResponse
    {
        $employees = Employee::orderBy('full_name')->get();
        return response()->json(['employees' => $employees]);
    }

    public function directory(): JsonResponse
    {
        $staff = Employee::where('status', 'Active')
            ->orderBy('full_name')
            ->get(['id', 'full_name']);
        return response()->json(['staff' => $staff]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'full_name' => ['required', 'string', 'max:255'],
            'phone' => ['required', 'string', 'max:20'],
            'address' => ['required', 'string'],
            'employee_type' => ['required', 'in:Salary,Daily Wages'],
            'monthly_salary' => ['nullable', 'numeric', 'min:0'],
            'daily_wage' => ['nullable', 'numeric', 'min:0'],
            'non_operational_daily_wage' => ['nullable', 'numeric', 'min:0'],
            'joining_date' => ['required', 'date'],
            'status' => ['required', 'in:Active,Inactive'],
            'login_pin' => ['required', 'string', 'min:4', 'max:20'],
            'photo' => ['nullable', 'file', 'image', 'max:5120'],
        ]);

        $normalizedPhone = AuthController::normalizePhone($validated['phone']);
        if (Employee::where('phone', $normalizedPhone)->exists() || User::where('phone', $normalizedPhone)->exists()) {
            return response()->json(['message' => 'An employee with this mobile number already exists.'], 422);
        }

        $emp = DB::transaction(function () use ($validated, $normalizedPhone, $request) {
            $digits = preg_replace('/\D+/', '', $normalizedPhone);
            $internalEmail = "emp_{$digits}@staff.chandandjsounds.local";

            $user = User::create([
                'name' => trim($validated['full_name']),
                'email' => $internalEmail,
                'phone' => $normalizedPhone,
                'app_role' => 'employee',
                'password' => Hash::make($validated['login_pin']),
            ]);

            $photoUrl = null;
            if ($request->hasFile('photo')) {
                $path = $request->file('photo')->store("employee-photos/{$user->id}", 'public');
                $photoUrl = Storage::url($path);
            }

            return Employee::create([
                'profile_id' => $user->id,
                'employee_code' => 'EMP-' . strtoupper(Str::random(6)),
                'full_name' => trim($validated['full_name']),
                'phone' => $normalizedPhone,
                'address' => trim($validated['address']),
                'photo_url' => $photoUrl,
                'employee_type' => $validated['employee_type'],
                'monthly_salary' => $validated['employee_type'] === 'Salary' ? ($validated['monthly_salary'] ?? 0) : null,
                'daily_wage' => $validated['employee_type'] === 'Daily Wages' ? ($validated['daily_wage'] ?? 0) : null,
                'non_operational_daily_wage' => $validated['employee_type'] === 'Daily Wages'
                    ? ($validated['non_operational_daily_wage'] ?? $validated['daily_wage'] ?? 0)
                    : null,
                'joining_date' => $validated['joining_date'],
                'status' => $validated['status'],
            ]);
        });

        return response()->json(['employee' => $emp], 201);
    }

    public function show(string $id): JsonResponse
    {
        $employee = Employee::findOrFail($id);

        return response()->json([
            'employee' => $employee,
            'attendance' => AttendanceRecord::with('booking:id,event_title,venue')
                ->where('employee_id', $id)
                ->orderByDesc('attendance_date')
                ->get(),
            'leave_balances' => MonthlyLeaveBalance::where('employee_id', $id)
                ->orderByDesc('leave_month')
                ->get(),
            'leave_requests' => LeaveRequest::where('employee_id', $id)
                ->orderByDesc('created_at')
                ->get(),
            'advances' => AdvancePayment::with('recoveries')
                ->where('employee_id', $id)
                ->orderByDesc('advance_date')
                ->get(),
            'fines' => UniformFine::where('employee_id', $id)
                ->orderByDesc('fine_date')
                ->get(),
            'petrol' => PetrolAllowance::where('employee_id', $id)
                ->orderByDesc('allowance_date')
                ->get(),
            'expenses' => EmployeeExpense::where('employee_id', $id)
                ->orderByDesc('expense_date')
                ->get(),
            'salaries' => SalaryPayment::where('employee_id', $id)
                ->orderByDesc('salary_month')
                ->get(),
            'bookings' => BookingAssignment::with('booking:id,event_title,event_date,start_time,end_time,venue,status')
                ->where('employee_id', $id)
                ->orderByDesc('assigned_at')
                ->get(),
        ]);
    }

    public function update(Request $request, string $id): JsonResponse
    {
        $employee = Employee::findOrFail($id);

        $validated = $request->validate([
            'full_name' => ['sometimes', 'required', 'string', 'max:255'],
            'phone' => ['sometimes', 'required', 'string', 'max:20'],
            'address' => ['sometimes', 'required', 'string'],
            'employee_type' => ['sometimes', 'required', 'in:Salary,Daily Wages'],
            'monthly_salary' => ['nullable', 'numeric', 'min:0'],
            'daily_wage' => ['nullable', 'numeric', 'min:0'],
            'non_operational_daily_wage' => ['nullable', 'numeric', 'min:0'],
            'joining_date' => ['sometimes', 'required', 'date'],
            'status' => ['sometimes', 'required', 'in:Active,Inactive'],
            'login_pin' => ['nullable', 'string', 'min:4', 'max:20'],
            'photo' => ['nullable', 'file', 'image', 'max:5120'],
        ]);

        if (isset($validated['phone'])) {
            $normalizedPhone = AuthController::normalizePhone($validated['phone']);
            if (Employee::where('phone', $normalizedPhone)->where('id', '!=', $id)->exists()) {
                return response()->json(['message' => 'Phone number already used by another employee.'], 422);
            }
            $validated['phone'] = $normalizedPhone;
        }

        if ($request->hasFile('photo')) {
            $path = $request->file('photo')->store("employee-photos/{$employee->id}", 'public');
            $validated['photo_url'] = Storage::url($path);
        }

        DB::transaction(function () use ($employee, $validated) {
            $employee->fill($validated);
            if ($employee->employee_type === 'Salary') {
                $employee->daily_wage = null;
                $employee->non_operational_daily_wage = null;
            } else {
                $employee->monthly_salary = null;
            }
            $employee->save();

            if ($employee->profile_id) {
                $user = User::find($employee->profile_id);
                if ($user) {
                    $user->name = $employee->full_name;
                    $user->phone = $employee->phone;
                    if (!empty($validated['login_pin'])) {
                        $user->password = Hash::make($validated['login_pin']);
                    }
                    $user->save();
                }
            }
        });

        return response()->json(['employee' => $employee->fresh()]);
    }

    public function updateMyProfile(Request $request): JsonResponse
    {
        $user = $request->user();
        $employee = Employee::where('profile_id', $user->id)->firstOrFail();

        $validated = $request->validate([
            'phone' => ['required', 'string', 'min:8', 'max:20'],
            'address' => ['required', 'string'],
            'photo' => ['nullable', 'file', 'image', 'max:5120'],
        ]);

        $normalizedPhone = AuthController::normalizePhone($validated['phone']);
        if (Employee::where('phone', $normalizedPhone)->where('id', '!=', $employee->id)->exists()) {
            return response()->json(['message' => 'Phone number already in use.'], 422);
        }

        if ($request->hasFile('photo')) {
            $path = $request->file('photo')->store("employee-photos/{$employee->id}", 'public');
            $employee->photo_url = Storage::url($path);
        }

        $employee->phone = $normalizedPhone;
        $employee->address = trim($validated['address']);
        $employee->save();

        $user->phone = $normalizedPhone;
        $user->save();

        return response()->json(['employee' => $employee]);
    }
}
