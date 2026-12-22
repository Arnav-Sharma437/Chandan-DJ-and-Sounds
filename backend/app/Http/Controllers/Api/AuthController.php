<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AppSetting;
use App\Models\Employee;
use App\Models\Notification;
use App\Models\RuleAcceptance;
use App\Models\RulePolicy;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

class AuthController extends Controller
{
    public static function normalizePhone(string $raw): string
    {
        $digits = preg_replace('/\D+/', '', $raw) ?? '';
        if (strlen($digits) === 10) {
            return '+91' . $digits;
        }
        if (strlen($digits) === 12 && str_starts_with($digits, '91')) {
            return '+' . $digits;
        }
        if (str_starts_with(trim($raw), '+')) {
            return '+' . $digits;
        }
        return '+91' . $digits;
    }

    public function publicRules(): JsonResponse
    {
        $settings = AppSetting::where('singleton_key', true)->first();
        $version = $settings?->current_rules_version ?? 1;
        $rules = RulePolicy::where('version', $version)
            ->where('is_active', true)
            ->orderBy('created_at')
            ->get();

        return response()->json([
            'version' => $version,
            'rules' => $rules,
        ]);
    }

    public function loginAdmin(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);

        $user = User::where('email', strtolower(trim($validated['email'])))->first();

        if (!$user || !Hash::check($validated['password'], $user->password)) {
            return response()->json(['message' => 'Invalid email or password.'], 401);
        }

        if ($user->app_role !== 'admin') {
            return response()->json(['message' => 'Admin privileges required.'], 403);
        }

        $token = $user->createToken('admin-portal')->plainTextToken;

        return response()->json([
            'token' => $token,
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'app_role' => $user->app_role,
            ],
        ]);
    }

    public function loginEmployee(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'phone' => ['required', 'string'],
            'pin' => ['required', 'string', 'min:4'],
            'rule_version' => ['nullable', 'integer', 'min:1'],
            'digital_signature' => ['nullable', 'string'],
        ]);

        $normalized = self::normalizePhone($validated['phone']);
        $user = User::where('phone', $normalized)->first();

        if (!$user || !Hash::check($validated['pin'], $user->password)) {
            return response()->json(['message' => 'Invalid mobile number or login PIN.'], 401);
        }

        if ($user->app_role !== 'employee') {
            return response()->json(['message' => 'Employee account required.'], 403);
        }

        $employee = Employee::where('profile_id', $user->id)->first();
        if (!$employee) {
            return response()->json(['message' => 'No employee profile linked to this account.'], 404);
        }

        if ($employee->status !== 'Active') {
            return response()->json(['message' => 'Your employee account is Inactive. Contact Admin.'], 403);
        }

        $settings = AppSetting::where('singleton_key', true)->first();
        $currentVersion = $settings?->current_rules_version ?? 1;

        if (!empty($validated['digital_signature']) && !empty($validated['rule_version'])) {
            if ((int) $validated['rule_version'] === $currentVersion) {
                RuleAcceptance::updateOrCreate(
                    [
                        'employee_id' => $employee->id,
                        'rule_version' => $currentVersion,
                    ],
                    [
                        'digital_signature' => $validated['digital_signature'],
                        'accepted_at' => now(),
                    ]
                );
            }
        }

        $token = $user->createToken('employee-portal')->plainTextToken;

        return response()->json([
            'token' => $token,
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'phone' => $user->phone,
                'app_role' => $user->app_role,
            ],
            'employee' => $employee,
        ]);
    }

    public function me(Request $request): JsonResponse
    {
        $user = $request->user();
        $settings = AppSetting::where('singleton_key', true)->first();
        $currentRulesVersion = $settings?->current_rules_version ?? 1;

        $employee = $user->app_role === 'employee'
            ? Employee::where('profile_id', $user->id)->first()
            : null;

        $latestAcceptance = $employee
            ? RuleAcceptance::where('employee_id', $employee->id)
                ->where('rule_version', $currentRulesVersion)
                ->first()
            : null;

        $unreadCount = Notification::where('recipient_profile_id', $user->id)
            ->where('is_read', false)
            ->count();

        return response()->json([
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'phone' => $user->phone,
                'app_role' => $user->app_role,
            ],
            'employee' => $employee,
            'current_rules_version' => $currentRulesVersion,
            'latest_acceptance' => $latestAcceptance,
            'has_accepted_latest_rules' => (bool) $latestAcceptance,
            'unread_notification_count' => $unreadCount,
        ]);
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()?->currentAccessToken()?->delete();
        return response()->json(['message' => 'Logged out successfully.']);
    }
}
