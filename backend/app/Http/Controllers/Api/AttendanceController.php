<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AttendanceRecord;
use App\Models\BookingAssignment;
use App\Models\Employee;
use App\Services\PayrollSyncService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AttendanceController extends Controller
{
    public function __construct(private readonly PayrollSyncService $payrollSync) {}

    private function computeDailyEarning(Employee $emp, string $status, string $workMode, string $dutySlot = 'Day'): float
    {
        if ($emp->employee_type !== 'Daily Wages' || $status === 'Absent') {
            return 0.0;
        }
        $rate = $workMode === 'Non-Operational'
            ? (float) ($emp->non_operational_daily_wage ?? $emp->daily_wage ?? 0)
            : (float) ($emp->daily_wage ?? 0);

        $weight = $status === 'Half Day' ? 0.5 : 1.0;
        $slotMultiplier = $dutySlot === 'Day + Night' ? 2.0 : 1.0;

        return round($rate * $weight * $slotMultiplier, 2);
    }

    public function index(Request $request): JsonResponse
    {
        $month = $request->query('month', Carbon::now('Asia/Kolkata')->format('Y-m'));
        $start = Carbon::parse("{$month}-01")->startOfMonth()->toDateString();
        $end = Carbon::parse("{$month}-01")->endOfMonth()->toDateString();

        $query = AttendanceRecord::with(['employee:id,full_name,employee_type', 'booking:id,event_title,venue'])
            ->whereBetween('attendance_date', [$start, $end])
            ->orderByDesc('attendance_date');

        if ($request->user()->app_role !== 'admin') {
            $empId = Employee::where('profile_id', $request->user()->id)->value('id');
            $query->where('employee_id', $empId);
        } elseif ($request->filled('employee_id')) {
            $query->where('employee_id', $request->query('employee_id'));
        }

        return response()->json(['records' => $query->get()]);
    }

    public function adminStore(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'employee_id' => ['required', 'uuid', 'exists:employees,id'],
            'attendance_date' => ['required', 'date'],
            'duty_slot' => ['required', 'in:Day,Night,Day + Night'],
            'status' => ['required', 'in:Present,Absent,Half Day'],
            'work_mode' => ['nullable', 'in:Operational,Non-Operational'],
            'bike_brought' => ['nullable', 'boolean'],
            'check_in_time' => ['nullable', 'date'],
            'check_out_time' => ['nullable', 'date'],
            'booking_id' => ['nullable', 'uuid', 'exists:bookings,id'],
            'remarks' => ['nullable', 'string'],
        ]);

        $today = Carbon::now('Asia/Kolkata')->toDateString();
        $yesterday = Carbon::now('Asia/Kolkata')->subDay()->toDateString();
        if ($validated['attendance_date'] < $yesterday || $validated['attendance_date'] > $today) {
            return response()->json([
                'message' => "Only today ({$today}) or yesterday ({$yesterday}) attendance can be marked.",
            ], 422);
        }

        if (AttendanceRecord::where('employee_id', $validated['employee_id'])
            ->whereDate('attendance_date', $validated['attendance_date'])
            ->exists()) {
            return response()->json([
                'message' => 'Attendance already marked for this employee on this date (1 entry per day).',
            ], 422);
        }

        $emp = Employee::findOrFail($validated['employee_id']);
        $workMode = $validated['work_mode'] ?? 'Operational';
        $earning = $this->computeDailyEarning($emp, $validated['status'], $workMode, $validated['duty_slot']);

        $record = AttendanceRecord::create([
            'employee_id' => $emp->id,
            'attendance_date' => $validated['attendance_date'],
            'duty_slot' => $validated['duty_slot'],
            'status' => $validated['status'],
            'work_mode' => $workMode,
            'daily_earning' => $earning,
            'bike_brought' => (bool) ($validated['bike_brought'] ?? false),
            'check_in_time' => $validated['check_in_time'] ?? ($validated['status'] !== 'Absent' ? now() : null),
            'check_out_time' => $validated['check_out_time'] ?? null,
            'booking_id' => $validated['booking_id'] ?? null,
            'marked_by' => $request->user()->id,
            'remarks' => $validated['remarks'] ?? null,
        ]);

        $this->payrollSync->syncBikePetrolFromAttendance($record, $request->user()->id);
        $this->payrollSync->syncEmployeeMonthlySalary($emp->id, $validated['attendance_date'], $request->user()->id);

        return response()->json(['record' => $record->load('employee:id,full_name,employee_type')], 201);
    }

    public function adminUpdate(Request $request, string $id): JsonResponse
    {
        $record = AttendanceRecord::findOrFail($id);
        $validated = $request->validate([
            'status' => ['required', 'in:Present,Absent,Half Day'],
            'duty_slot' => ['sometimes', 'in:Day,Night,Day + Night'],
            'work_mode' => ['nullable', 'in:Operational,Non-Operational'],
            'bike_brought' => ['nullable', 'boolean'],
            'check_in_time' => ['nullable', 'date'],
            'check_out_time' => ['nullable', 'date'],
            'booking_id' => ['nullable', 'uuid', 'exists:bookings,id'],
            'remarks' => ['nullable', 'string'],
        ]);

        $emp = Employee::findOrFail($record->employee_id);
        $workMode = $validated['work_mode'] ?? $record->work_mode;
        $dutySlot = $validated['duty_slot'] ?? $record->duty_slot;
        $earning = $this->computeDailyEarning($emp, $validated['status'], $workMode, $dutySlot);

        $record->update([
            'status' => $validated['status'],
            'duty_slot' => $dutySlot,
            'work_mode' => $workMode,
            'daily_earning' => $earning,
            'bike_brought' => $validated['bike_brought'] ?? $record->bike_brought,
            'check_in_time' => $validated['check_in_time'] ?? $record->check_in_time,
            'check_out_time' => $validated['check_out_time'] ?? $record->check_out_time,
            'booking_id' => $validated['booking_id'] ?? $record->booking_id,
            'remarks' => $validated['remarks'] ?? $record->remarks,
            'corrected_by' => $request->user()->id,
            'corrected_at' => now(),
        ]);

        $this->payrollSync->syncBikePetrolFromAttendance($record, $request->user()->id);
        $this->payrollSync->syncEmployeeMonthlySalary($emp->id, $record->attendance_date->toDateString(), $request->user()->id);

        return response()->json(['record' => $record->fresh()]);
    }

    public function employeeCheckIn(Request $request): JsonResponse
    {
        $emp = Employee::where('profile_id', $request->user()->id)->firstOrFail();
        if ($emp->status !== 'Active') {
            return response()->json(['message' => 'Inactive employees cannot mark attendance.'], 403);
        }

        $validated = $request->validate([
            'attendance_date' => ['nullable', 'date'],
            'duty_slot' => ['required', 'in:Day,Night,Day + Night'],
            'status' => ['required', 'in:Present,Absent,Half Day'],
            'work_mode' => ['nullable', 'in:Operational,Non-Operational'],
            'bike_brought' => ['nullable', 'boolean'],
            'booking_id' => ['nullable', 'uuid', 'exists:bookings,id'],
            'lat' => ['nullable', 'numeric'],
            'lng' => ['nullable', 'numeric'],
            'location_status' => ['nullable', 'string', 'max:40'],
            'remarks' => ['nullable', 'string'],
        ]);

        $today = Carbon::now('Asia/Kolkata')->toDateString();
        $yesterday = Carbon::now('Asia/Kolkata')->subDay()->toDateString();
        $targetDate = $validated['attendance_date'] ?? $today;

        if ($targetDate < $yesterday || $targetDate > $today) {
            return response()->json([
                'message' => "Only today ({$today}) or yesterday ({$yesterday}) attendance can be marked.",
            ], 422);
        }

        if (!empty($validated['booking_id'])) {
            $isAssigned = BookingAssignment::where('booking_id', $validated['booking_id'])
                ->where('employee_id', $emp->id)
                ->exists();
            if (!$isAssigned) {
                return response()->json(['message' => 'Selected booking is not assigned to you.'], 403);
            }
        }

        if (AttendanceRecord::where('employee_id', $emp->id)->whereDate('attendance_date', $targetDate)->exists()) {
            return response()->json([
                'message' => "Attendance already marked for {$targetDate}. Only one attendance per day is allowed.",
            ], 422);
        }

        $workMode = $validated['work_mode'] ?? 'Operational';
        $earning = $this->computeDailyEarning($emp, $validated['status'], $workMode, $validated['duty_slot']);

        $record = AttendanceRecord::create([
            'employee_id' => $emp->id,
            'attendance_date' => $targetDate,
            'duty_slot' => $validated['duty_slot'],
            'status' => $validated['status'],
            'work_mode' => $workMode,
            'daily_earning' => $earning,
            'bike_brought' => (bool) ($validated['bike_brought'] ?? false),
            'check_in_time' => $validated['status'] !== 'Absent' ? now() : null,
            'check_in_lat' => $validated['lat'] ?? null,
            'check_in_lng' => $validated['lng'] ?? null,
            'check_in_location_status' => $validated['location_status'] ?? 'Unavailable',
            'booking_id' => $validated['booking_id'] ?? null,
            'marked_by' => $request->user()->id,
            'remarks' => $validated['remarks'] ?? null,
        ]);

        $this->payrollSync->syncBikePetrolFromAttendance($record, $request->user()->id);
        $this->payrollSync->syncEmployeeMonthlySalary($emp->id, $targetDate, $request->user()->id);

        return response()->json(['record' => $record], 201);
    }

    public function employeeCheckOut(Request $request, string $id): JsonResponse
    {
        $emp = Employee::where('profile_id', $request->user()->id)->firstOrFail();
        $record = AttendanceRecord::where('id', $id)->where('employee_id', $emp->id)->firstOrFail();

        if ($record->check_out_time) {
            return response()->json(['message' => 'Check-out already recorded for this entry.'], 422);
        }

        $validated = $request->validate([
            'lat' => ['nullable', 'numeric'],
            'lng' => ['nullable', 'numeric'],
            'location_status' => ['nullable', 'string', 'max:40'],
        ]);

        $record->update([
            'check_out_time' => now(),
            'check_out_lat' => $validated['lat'] ?? null,
            'check_out_lng' => $validated['lng'] ?? null,
            'check_out_location_status' => $validated['location_status'] ?? 'Unavailable',
        ]);

        return response()->json(['record' => $record->fresh()]);
    }

    public function employeeAddNightDuty(Request $request, string $id): JsonResponse
    {
        $emp = Employee::where('profile_id', $request->user()->id)->firstOrFail();
        $record = AttendanceRecord::where('id', $id)->where('employee_id', $emp->id)->firstOrFail();

        $today = Carbon::now('Asia/Kolkata')->toDateString();
        $yesterday = Carbon::now('Asia/Kolkata')->subDay()->toDateString();
        $attDate = $record->attendance_date->toDateString();

        if ($attDate < $yesterday || $attDate > $today) {
            return response()->json(['message' => 'Night duty can only be added for today or yesterday.'], 422);
        }
        if ($record->status === 'Absent') {
            return response()->json(['message' => 'Cannot add night duty to an Absent record.'], 422);
        }
        if ($record->duty_slot !== 'Day') {
            return response()->json(['message' => 'Night duty is already included for this day.'], 422);
        }

        $earning = $this->computeDailyEarning($emp, $record->status, $record->work_mode ?? 'Operational', 'Day + Night');
        $record->update([
            'duty_slot' => 'Day + Night',
            'daily_earning' => $earning,
        ]);

        $this->payrollSync->syncEmployeeMonthlySalary($emp->id, $attDate, $request->user()->id);

        return response()->json(['record' => $record->fresh()]);
    }
}
