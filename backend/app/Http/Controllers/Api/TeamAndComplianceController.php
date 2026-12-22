<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AppSetting;
use App\Models\AttendanceRecord;
use App\Models\Booking;
use App\Models\Employee;
use App\Models\LeaveRequest;
use App\Models\Notification;
use App\Models\OffSeasonTask;
use App\Models\RuleAcceptance;
use App\Models\RulePolicy;
use App\Models\SalaryPayment;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class TeamAndComplianceController extends Controller
{
    public function tasksIndex(): JsonResponse
    {
        $tasks = OffSeasonTask::with(['employee:id,full_name', 'creator:id,name,app_role'])
            ->orderBy('due_date')
            ->orderByDesc('created_at')
            ->get()
            ->map(fn ($t) => [
                'id' => $t->id,
                'title' => $t->title,
                'category' => $t->category,
                'assigned_employee_id' => $t->assigned_employee_id,
                'assigned_employee_name' => $t->employee?->full_name,
                'due_date' => $t->due_date->toDateString(),
                'priority' => $t->priority,
                'status' => $t->status,
                'notes' => $t->notes,
                'created_by' => $t->created_by,
                'creator_name' => $t->creator?->app_role === 'admin' ? 'Admin' : ($t->creator?->name ?? 'Staff'),
                'created_at' => $t->created_at?->toIso8601String(),
            ]);

        return response()->json(['tasks' => $tasks]);
    }

    public function tasksStore(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'category' => ['required', 'in:Speaker Maintenance,Cable & Truss Check,Vehicle Service,Warehouse'],
            'assigned_employee_id' => ['nullable', 'uuid', 'exists:employees,id'],
            'due_date' => ['required', 'date'],
            'priority' => ['required', 'in:High,Medium,Low'],
            'notes' => ['nullable', 'string'],
        ]);

        $task = OffSeasonTask::create([
            ...$validated,
            'status' => 'Pending',
            'created_by' => $request->user()->id,
        ]);

        if ($task->assigned_employee_id) {
            $profileId = Employee::where('id', $task->assigned_employee_id)->value('profile_id');
            if ($profileId) {
                Notification::create([
                    'recipient_profile_id' => $profileId,
                    'title' => 'New Task Assigned',
                    'message' => "{$task->title} ({$task->category}) — Due {$task->due_date->toDateString()}.",
                    'type' => 'task_assignment',
                    'related_entity_type' => 'off_season_task',
                    'related_entity_id' => $task->id,
                ]);
            }
        }

        return response()->json(['task' => $task], 201);
    }

    public function tasksUpdateStatus(Request $request, string $id): JsonResponse
    {
        $task = OffSeasonTask::findOrFail($id);
        $user = $request->user();

        if ($user->app_role !== 'admin') {
            $empId = Employee::where('profile_id', $user->id)->value('id');
            if ($task->assigned_employee_id !== $empId && $task->created_by !== $user->id) {
                return response()->json(['message' => 'You can only update tasks assigned to or created by you.'], 403);
            }
        }

        $validated = $request->validate(['status' => ['required', 'in:Pending,In Progress,Completed']]);
        $task->update(['status' => $validated['status']]);

        return response()->json(['task' => $task->fresh()]);
    }

    public function rulesIndex(): JsonResponse
    {
        $settings = AppSetting::where('singleton_key', true)->first();
        $rules = RulePolicy::orderByDesc('version')->orderBy('created_at')->get();
        $acceptances = RuleAcceptance::with('employee:id,full_name')->orderByDesc('accepted_at')->get();

        return response()->json([
            'current_version' => $settings?->current_rules_version ?? 1,
            'rules' => $rules,
            'acceptances' => $acceptances,
        ]);
    }

    public function adminPublishRulesVersion(Request $request): JsonResponse
    {
        $settings = AppSetting::where('singleton_key', true)->firstOrFail();
        $nextVersion = $settings->current_rules_version + 1;

        $currentRules = RulePolicy::where('version', $settings->current_rules_version)->get();
        foreach ($currentRules as $rule) {
            RulePolicy::create([
                'rule_key' => $rule->rule_key,
                'category' => $rule->category,
                'title_en' => $rule->title_en,
                'title_hi' => $rule->title_hi,
                'content_en' => $rule->content_en,
                'content_hi' => $rule->content_hi,
                'version' => $nextVersion,
                'is_active' => true,
                'published_by' => $request->user()->id,
            ]);
        }

        $settings->update([
            'current_rules_version' => $nextVersion,
            'updated_by' => $request->user()->id,
        ]);

        $profileIds = Employee::where('status', 'Active')->whereNotNull('profile_id')->pluck('profile_id');
        foreach ($profileIds as $pid) {
            Notification::create([
                'recipient_profile_id' => $pid,
                'title' => "Rules Updated (v{$nextVersion})",
                'message' => 'Company rules have been updated. Please review and digitally sign the new agreement.',
                'type' => 'rules_update',
            ]);
        }

        return response()->json(['current_version' => $nextVersion]);
    }

    public function employeeAcceptRules(Request $request): JsonResponse
    {
        $emp = Employee::where('profile_id', $request->user()->id)->firstOrFail();
        $settings = AppSetting::where('singleton_key', true)->first();
        $currentVersion = $settings?->current_rules_version ?? 1;

        $validated = $request->validate([
            'rule_version' => ['required', 'integer'],
            'digital_signature' => ['required', 'string', 'min:10'],
        ]);

        if ((int) $validated['rule_version'] !== $currentVersion) {
            return response()->json(['message' => "Please accept the latest active rules version (v{$currentVersion})."], 422);
        }

        $acceptance = RuleAcceptance::updateOrCreate(
            ['employee_id' => $emp->id, 'rule_version' => $currentVersion],
            ['digital_signature' => $validated['digital_signature'], 'accepted_at' => now()]
        );

        return response()->json(['acceptance' => $acceptance]);
    }

    public function notificationsIndex(Request $request): JsonResponse
    {
        $notifications = Notification::where('recipient_profile_id', $request->user()->id)
            ->orderByDesc('created_at')
            ->limit(100)
            ->get();

        return response()->json(['notifications' => $notifications]);
    }

    public function markNotificationRead(Request $request, string $id): JsonResponse
    {
        $notif = Notification::where('id', $id)
            ->where('recipient_profile_id', $request->user()->id)
            ->firstOrFail();
        $notif->update(['is_read' => true, 'read_at' => now()]);
        return response()->json(['notification' => $notif]);
    }

    public function markAllNotificationsRead(Request $request): JsonResponse
    {
        Notification::where('recipient_profile_id', $request->user()->id)
            ->where('is_read', false)
            ->update(['is_read' => true, 'read_at' => now()]);
        return response()->json(['message' => 'All notifications marked as read.']);
    }

    public function settingsShow(): JsonResponse
    {
        return response()->json([
            'settings' => AppSetting::where('singleton_key', true)->first(),
        ]);
    }

    public function adminUpdateSettings(Request $request): JsonResponse
    {
        $settings = AppSetting::where('singleton_key', true)->firstOrFail();
        $validated = $request->validate([
            'business_name' => ['sometimes', 'string', 'max:255'],
            'business_phone' => ['nullable', 'string', 'max:20'],
            'is_peak_season' => ['sometimes', 'boolean'],
        ]);

        $settings->update([...$validated, 'updated_by' => $request->user()->id]);
        return response()->json(['settings' => $settings->fresh()]);
    }

    public function adminDashboardSummary(): JsonResponse
    {
        $today = Carbon::now('Asia/Kolkata')->toDateString();
        $weekStart = Carbon::now('Asia/Kolkata')->subDays(6)->toDateString();

        $totalEmployees = Employee::count();
        $activeEmployees = Employee::where('status', 'Active')->count();
        $weekAtt = AttendanceRecord::whereBetween('attendance_date', [$weekStart, $today])->get();
        $todayAtt = $weekAtt->filter(fn ($a) => $a->attendance_date->toDateString() === $today);

        $upcomingBookings = Booking::with('assignments:id,booking_id')
            ->whereDate('event_date', '>=', $today)
            ->whereIn('status', ['Confirmed', 'Crew Pending', 'In Progress'])
            ->orderBy('event_date')
            ->limit(5)
            ->get();

        $pendingLeaves = LeaveRequest::with('employee:id,full_name')
            ->where('status', 'Pending')
            ->orderByDesc('created_at')
            ->limit(5)
            ->get();

        $pendingSalaries = SalaryPayment::with('employee:id,full_name')
            ->whereIn('status', ['Pending', 'Partial'])
            ->orderByDesc('salary_month')
            ->limit(5)
            ->get();

        $weekly = [];
        for ($i = 6; $i >= 0; $i--) {
            $d = Carbon::now('Asia/Kolkata')->subDays($i);
            $iso = $d->toDateString();
            $dayRows = $weekAtt->filter(fn ($a) => $a->attendance_date->toDateString() === $iso);
            $weekly[] = [
                'day' => $d->format('D'),
                'present' => $dayRows->where('status', '!=', 'Absent')->count(),
                'absent' => $dayRows->where('status', 'Absent')->count(),
            ];
        }

        return response()->json([
            'total_employees' => $totalEmployees,
            'active_employees' => $activeEmployees,
            'present_today' => $todayAtt->where('status', '!=', 'Absent')->count(),
            'absent_today' => $todayAtt->where('status', 'Absent')->count(),
            'upcoming_bookings' => $upcomingBookings,
            'pending_leaves' => $pendingLeaves,
            'pending_salaries' => $pendingSalaries,
            'pending_salary_total' => (float) $pendingSalaries->sum('pending_amount'),
            'weekly_overview' => $weekly,
        ]);
    }
}
