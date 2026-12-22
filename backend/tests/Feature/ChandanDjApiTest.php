<?php

namespace Tests\Feature;

use App\Models\Booking;
use App\Models\Employee;
use App\Models\SalaryPayment;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class ChandanDjApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
    }

    private function getAdminToken(): string
    {
        $res = $this->postJson('/api/auth/admin/login', [
            'email' => env('ADMIN_EMAIL', 'admin@chandandjsounds.com'),
            'password' => env('ADMIN_PASSWORD', 'ChangeMeAdmin@2026'),
        ]);
        $res->assertOk();
        return $res->json('token');
    }

    public function test_admin_creates_employee_and_employee_logs_in_with_rules_acceptance(): void
    {
        $adminToken = $this->getAdminToken();

        $createRes = $this->withToken($adminToken)->postJson('/api/admin/employees', [
            'full_name' => 'Rahul Kumar',
            'phone' => '9876543210',
            'address' => 'Shimla, HP',
            'employee_type' => 'Daily Wages',
            'daily_wage' => 500,
            'non_operational_daily_wage' => 300,
            'joining_date' => Carbon::now('Asia/Kolkata')->toDateString(),
            'status' => 'Active',
            'login_pin' => '123456',
        ]);
        $createRes->assertCreated();

        $loginRes = $this->postJson('/api/auth/employee/login', [
            'phone' => '9876543210',
            'pin' => '123456',
            'rule_version' => 1,
            'digital_signature' => 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk',
        ]);
        $loginRes->assertOk();
        $empToken = $loginRes->json('token');

        // Employee cannot access Admin endpoints
        $this->app['auth']->forgetGuards();
        $this->withToken($empToken)->getJson('/api/admin/employees')->assertForbidden();

        // Check me endpoint reports rules accepted
        $meRes = $this->withToken($empToken)->getJson('/api/auth/me');
        $meRes->assertOk()->assertJsonPath('has_accepted_latest_rules', true);
    }

    public function test_attendance_rules_and_auto_payroll_sync(): void
    {
        $adminToken = $this->getAdminToken();

        $empRes = $this->withToken($adminToken)->postJson('/api/admin/employees', [
            'full_name' => 'Sahil Verma',
            'phone' => '9123456789',
            'address' => 'Solan',
            'employee_type' => 'Daily Wages',
            'daily_wage' => 500,
            'non_operational_daily_wage' => 300,
            'joining_date' => Carbon::now('Asia/Kolkata')->toDateString(),
            'status' => 'Active',
            'login_pin' => '654321',
        ])->assertCreated();

        $empId = $empRes->json('employee.id');

        $empToken = $this->postJson('/api/auth/employee/login', [
            'phone' => '9123456789',
            'pin' => '654321',
        ])->json('token');
        $this->app['auth']->forgetGuards();

        $today = Carbon::now('Asia/Kolkata')->toDateString();
        $twoDaysAgo = Carbon::now('Asia/Kolkata')->subDays(2)->toDateString();

        // 2 days ago is blocked
        $this->withToken($empToken)->postJson('/api/employee/attendance/check-in', [
            'attendance_date' => $twoDaysAgo,
            'duty_slot' => 'Day',
            'status' => 'Present',
        ])->assertStatus(422);

        // Today check-in with bike brought succeeds & syncs ₹500 + ₹40 petrol
        $checkIn = $this->withToken($empToken)->postJson('/api/employee/attendance/check-in', [
            'attendance_date' => $today,
            'duty_slot' => 'Day',
            'status' => 'Present',
            'work_mode' => 'Operational',
            'bike_brought' => true,
            'lat' => 31.1048,
            'lng' => 77.1734,
            'location_status' => 'Captured',
        ])->assertCreated();

        $attId = $checkIn->json('record.id');

        // Duplicate same-day check-in is blocked
        $this->withToken($empToken)->postJson('/api/employee/attendance/check-in', [
            'attendance_date' => $today,
            'duty_slot' => 'Night',
            'status' => 'Present',
        ])->assertStatus(422);

        // Upgrade Day -> Day + Night
        $this->withToken($empToken)->postJson("/api/employee/attendance/{$attId}/add-night")
            ->assertOk()
            ->assertJsonPath('record.duty_slot', 'Day + Night');

        // Fine (₹100) + Salary check (500 + 40 - 100 = 440)
        $this->app['auth']->forgetGuards();
        $this->withToken($adminToken)->postJson('/api/admin/fines', [
            'employee_id' => $empId,
            'fine_date' => $today,
            'remarks' => 'No uniform T-shirt',
        ])->assertCreated();

        $salary = SalaryPayment::where('employee_id', $empId)->first();
        $this->assertNotNull($salary);
        $this->assertEquals(1000.0, $salary->daily_earnings_total);
        $this->assertEquals(40.0, $salary->petrol_allowance);
        $this->assertEquals(100.0, $salary->fine_deduction);
        $this->assertEquals(940.0, $salary->final_salary);

        // Overpayment blocked
        $this->withToken($adminToken)->postJson("/api/admin/salaries/{$salary->id}/transactions", [
            'amount' => 1000,
            'payment_date' => $today,
            'payment_mode' => 'UPI',
        ])->assertStatus(422);

        // Valid partial payment succeeds
        $this->withToken($adminToken)->postJson("/api/admin/salaries/{$salary->id}/transactions", [
            'amount' => 200,
            'payment_date' => $today,
            'payment_mode' => 'Cash',
        ])->assertOk()
            ->assertJsonPath('salary.paid_amount', 200)
            ->assertJsonPath('salary.pending_amount', 740)
            ->assertJsonPath('salary.status', 'Partial');
    }

    public function test_employee_booking_privacy_and_shared_tasks(): void
    {
        $adminToken = $this->getAdminToken();

        $empRes = $this->withToken($adminToken)->postJson('/api/admin/employees', [
            'full_name' => 'Aman Singh',
            'phone' => '9988776655',
            'address' => 'Kullu',
            'employee_type' => 'Salary',
            'monthly_salary' => 18000,
            'joining_date' => Carbon::now('Asia/Kolkata')->toDateString(),
            'status' => 'Active',
            'login_pin' => '112233',
        ])->assertCreated();
        $empId = $empRes->json('employee.id');

        $bkRes = $this->withToken($adminToken)->postJson('/api/admin/bookings', [
            'event_title' => 'Royal Wedding',
            'client_name' => 'Secret Client',
            'client_phone' => '9000000000',
            'venue' => 'Grand Palace',
            'event_date' => Carbon::now('Asia/Kolkata')->addDay()->toDateString(),
            'start_time' => '18:00',
            'end_time' => '23:30',
            'package_type' => 'VIP DJ',
            'amount' => 75000,
            'required_crew' => 2,
            'status' => 'Crew Pending',
            'items_to_carry' => '4 JBL Tops, 2 Dual Bass',
            'notes' => 'Private admin note',
        ])->assertCreated();
        $bookingId = $bkRes->json('booking.id');

        $this->withToken($adminToken)->postJson("/api/admin/bookings/{$bookingId}/assign", [
            'employee_id' => $empId,
        ])->assertCreated();

        $empToken = $this->postJson('/api/auth/employee/login', [
            'phone' => '9988776655',
            'pin' => '112233',
        ])->json('token');
        $this->app['auth']->forgetGuards();

        $myBookings = $this->withToken($empToken)->getJson('/api/employee/bookings')->assertOk();
        $first = $myBookings->json('bookings.0');
        $this->assertEquals('Grand Palace', $first['venue']);
        $this->assertEquals('4 JBL Tops, 2 Dual Bass', $first['items_to_carry']);
        $this->assertArrayNotHasKey('client_name', $first);
        $this->assertArrayNotHasKey('client_phone', $first);
        $this->assertArrayNotHasKey('amount', $first);
        $this->assertArrayNotHasKey('notes', $first);

        // Shared task created by employee
        $this->withToken($empToken)->postJson('/api/tasks', [
            'title' => 'Check Mixer Cables',
            'category' => 'Cable & Truss Check',
            'assigned_employee_id' => $empId,
            'due_date' => Carbon::now('Asia/Kolkata')->toDateString(),
            'priority' => 'High',
        ])->assertCreated();

        $this->app['auth']->forgetGuards();
        $this->withToken($adminToken)->getJson('/api/tasks')
            ->assertOk()
            ->assertJsonCount(1, 'tasks');
    }
}
