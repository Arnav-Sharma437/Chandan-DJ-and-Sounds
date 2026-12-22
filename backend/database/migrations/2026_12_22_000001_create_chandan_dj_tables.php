<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('employees', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('profile_id')->nullable()->unique()->constrained('users')->nullOnDelete();
            $table->string('employee_code', 40)->unique();
            $table->string('full_name');
            $table->string('phone', 20)->unique();
            $table->text('address');
            $table->text('photo_url')->nullable();
            $table->enum('employee_type', ['Salary', 'Daily Wages'])->default('Salary');
            $table->decimal('monthly_salary', 10, 2)->nullable();
            $table->decimal('daily_wage', 10, 2)->nullable();
            $table->decimal('non_operational_daily_wage', 10, 2)->nullable();
            $table->date('joining_date');
            $table->enum('status', ['Active', 'Inactive'])->default('Active');
            $table->timestamps();
        });

        Schema::create('bookings', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('booking_code', 40)->unique();
            $table->string('event_title');
            $table->string('client_name');
            $table->string('client_phone', 20);
            $table->text('venue');
            $table->date('event_date')->index();
            $table->time('start_time');
            $table->time('end_time');
            $table->string('package_type');
            $table->decimal('amount', 12, 2)->default(0);
            $table->unsignedInteger('required_crew')->default(1);
            $table->enum('status', ['Crew Pending', 'Confirmed', 'In Progress', 'Completed', 'Cancelled'])->default('Crew Pending');
            $table->text('items_to_carry')->nullable();
            $table->text('notes')->nullable();
            $table->foreignUuid('created_by')->constrained('users');
            $table->timestamps();
        });

        Schema::create('booking_assignments', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('booking_id')->constrained('bookings')->cascadeOnDelete();
            $table->foreignUuid('employee_id')->constrained('employees')->cascadeOnDelete();
            $table->foreignUuid('assigned_by')->constrained('users');
            $table->timestamp('assigned_at')->useCurrent();
            $table->timestamps();

            $table->unique(['booking_id', 'employee_id']);
        });

        Schema::create('attendance_records', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('employee_id')->constrained('employees')->cascadeOnDelete();
            $table->date('attendance_date');
            $table->enum('duty_slot', ['Day', 'Night', 'Day + Night'])->default('Day');
            $table->enum('status', ['Present', 'Absent', 'Half Day'])->default('Present');
            $table->enum('work_mode', ['Operational', 'Non-Operational'])->default('Operational');
            $table->decimal('daily_earning', 10, 2)->default(0);
            $table->boolean('bike_brought')->default(false);
            $table->timestamp('check_in_time')->nullable();
            $table->timestamp('check_out_time')->nullable();
            $table->double('check_in_lat')->nullable();
            $table->double('check_in_lng')->nullable();
            $table->string('check_in_location_status', 40)->nullable();
            $table->double('check_out_lat')->nullable();
            $table->double('check_out_lng')->nullable();
            $table->string('check_out_location_status', 40)->nullable();
            $table->foreignUuid('booking_id')->nullable()->constrained('bookings')->nullOnDelete();
            $table->foreignUuid('marked_by')->constrained('users');
            $table->foreignUuid('corrected_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('corrected_at')->nullable();
            $table->text('remarks')->nullable();
            $table->timestamps();

            $table->unique(['employee_id', 'attendance_date']);
        });

        Schema::create('advance_payments', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('employee_id')->constrained('employees')->cascadeOnDelete();
            $table->decimal('requested_amount', 10, 2);
            $table->decimal('approved_amount', 10, 2)->nullable();
            $table->decimal('recovered_amount', 10, 2)->default(0);
            $table->date('advance_date');
            $table->text('reason');
            $table->enum('entry_source', ['Employee Request', 'Admin Direct'])->default('Employee Request');
            $table->enum('status', ['Pending', 'Approved', 'Rejected', 'Partially Recovered', 'Settled'])->default('Pending');
            $table->foreignUuid('approved_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('approved_at')->nullable();
            $table->text('admin_remarks')->nullable();
            $table->foreignUuid('created_by')->constrained('users');
            $table->timestamps();
        });

        Schema::create('salary_payments', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('employee_id')->constrained('employees')->cascadeOnDelete();
            $table->date('salary_month');
            $table->enum('employee_type_snapshot', ['Salary', 'Daily Wages']);
            $table->decimal('base_rate_snapshot', 10, 2);
            $table->decimal('working_days', 5, 1)->default(0);
            $table->decimal('daily_earnings_total', 10, 2)->default(0);
            $table->decimal('night_duty_payment', 10, 2)->default(0);
            $table->decimal('petrol_allowance', 10, 2)->default(0);
            $table->decimal('approved_expenses_total', 10, 2)->default(0);
            $table->decimal('advance_deduction', 10, 2)->default(0);
            $table->decimal('fine_deduction', 10, 2)->default(0);
            $table->decimal('final_salary', 10, 2)->default(0);
            $table->decimal('paid_amount', 10, 2)->default(0);
            $table->decimal('pending_amount', 10, 2)->default(0);
            $table->enum('status', ['Pending', 'Partial', 'Paid'])->default('Pending');
            $table->text('remarks')->nullable();
            $table->foreignUuid('processed_by')->constrained('users');
            $table->timestamps();

            $table->unique(['employee_id', 'salary_month']);
        });

        Schema::create('salary_transactions', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('salary_payment_id')->constrained('salary_payments')->cascadeOnDelete();
            $table->foreignUuid('employee_id')->constrained('employees')->cascadeOnDelete();
            $table->decimal('amount', 10, 2);
            $table->date('payment_date');
            $table->enum('payment_mode', ['Cash', 'UPI']);
            $table->text('reference_note')->nullable();
            $table->foreignUuid('recorded_by')->constrained('users');
            $table->timestamps();
        });

        Schema::create('advance_recoveries', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('advance_id')->constrained('advance_payments')->cascadeOnDelete();
            $table->foreignUuid('employee_id')->constrained('employees')->cascadeOnDelete();
            $table->foreignUuid('salary_payment_id')->nullable()->constrained('salary_payments')->nullOnDelete();
            $table->decimal('recovered_amount', 10, 2);
            $table->date('recovery_date');
            $table->text('notes')->nullable();
            $table->foreignUuid('recorded_by')->constrained('users');
            $table->timestamps();
        });

        Schema::create('leave_requests', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('employee_id')->constrained('employees')->cascadeOnDelete();
            $table->enum('leave_type', ['Paid', 'Casual', 'Sick', 'Emergency'])->default('Paid');
            $table->date('from_date');
            $table->date('to_date');
            $table->decimal('days_count', 4, 1);
            $table->boolean('is_paid_leave')->default(false);
            $table->boolean('notified_owner_by_phone')->default(false);
            $table->boolean('is_event_day_conflict')->default(false);
            $table->boolean('is_peak_season')->default(false);
            $table->text('reason');
            $table->enum('status', ['Pending', 'Approved', 'Rejected'])->default('Pending');
            $table->foreignUuid('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('reviewed_at')->nullable();
            $table->text('admin_remarks')->nullable();
            $table->timestamps();
        });

        Schema::create('monthly_leave_balances', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('employee_id')->constrained('employees')->cascadeOnDelete();
            $table->date('leave_month');
            $table->unsignedInteger('allocated_paid_leaves')->default(3);
            $table->unsignedInteger('used_paid_leaves')->default(0);
            $table->unsignedInteger('expired_leaves')->default(0);
            $table->timestamps();

            $table->unique(['employee_id', 'leave_month']);
        });

        Schema::create('petrol_allowances', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('employee_id')->constrained('employees')->cascadeOnDelete();
            $table->date('allowance_date');
            $table->boolean('brought_bike')->default(false);
            $table->boolean('is_qualifying_day')->default(true);
            $table->decimal('amount', 10, 2)->default(0);
            $table->text('notes')->nullable();
            $table->foreignUuid('managed_by')->constrained('users');
            $table->timestamps();

            $table->unique(['employee_id', 'allowance_date']);
        });

        Schema::create('uniform_fines', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('employee_id')->constrained('employees')->cascadeOnDelete();
            $table->date('fine_date');
            $table->decimal('amount', 10, 2)->default(100);
            $table->enum('status', ['Pending', 'Deducted', 'Waived'])->default('Pending');
            $table->text('remarks')->nullable();
            $table->foreignUuid('issued_by')->constrained('users');
            $table->timestamps();
        });

        Schema::create('off_season_tasks', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('title');
            $table->enum('category', ['Speaker Maintenance', 'Cable & Truss Check', 'Vehicle Service', 'Warehouse']);
            $table->foreignUuid('assigned_employee_id')->nullable()->constrained('employees')->nullOnDelete();
            $table->date('due_date');
            $table->enum('priority', ['High', 'Medium', 'Low'])->default('Medium');
            $table->enum('status', ['Pending', 'In Progress', 'Completed'])->default('Pending');
            $table->text('notes')->nullable();
            $table->foreignUuid('created_by')->constrained('users');
            $table->timestamps();
        });

        Schema::create('rules_policies', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('rule_key', 60);
            $table->enum('category', ['Attendance', 'Leave', 'Uniform & Conduct', 'Equipment Care', 'Payments', 'General']);
            $table->string('title_en');
            $table->string('title_hi');
            $table->text('content_en');
            $table->text('content_hi');
            $table->unsignedInteger('version')->default(1);
            $table->boolean('is_active')->default(true);
            $table->foreignUuid('published_by')->constrained('users');
            $table->timestamps();

            $table->unique(['rule_key', 'version']);
        });

        Schema::create('rule_acceptances', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('employee_id')->constrained('employees')->cascadeOnDelete();
            $table->unsignedInteger('rule_version');
            $table->longText('digital_signature');
            $table->timestamp('accepted_at')->useCurrent();
            $table->timestamps();

            $table->unique(['employee_id', 'rule_version']);
        });

        Schema::create('app_settings', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->boolean('singleton_key')->default(true)->unique();
            $table->string('business_name')->default('Chandan DJ & Sounds');
            $table->string('business_phone', 20)->nullable();
            $table->decimal('petrol_allowance_per_day', 10, 2)->default(40);
            $table->decimal('uniform_fine_amount', 10, 2)->default(100);
            $table->unsignedInteger('monthly_paid_leave_limit')->default(3);
            $table->unsignedInteger('salary_window_start_day')->default(1);
            $table->unsignedInteger('salary_window_end_day')->default(5);
            $table->boolean('is_peak_season')->default(true);
            $table->unsignedInteger('current_rules_version')->default(1);
            $table->foreignUuid('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        Schema::create('employee_expenses', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('employee_id')->constrained('employees')->cascadeOnDelete();
            $table->date('expense_date');
            $table->decimal('amount', 10, 2);
            $table->text('description');
            $table->text('receipt_url')->nullable();
            $table->enum('status', ['Pending', 'Approved', 'Rejected'])->default('Pending');
            $table->foreignUuid('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('reviewed_at')->nullable();
            $table->text('admin_remarks')->nullable();
            $table->timestamps();
        });

        Schema::create('daily_book_entries', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->date('entry_date')->index();
            $table->enum('entry_type', ['Income', 'Expense']);
            $table->enum('payment_direction', ['Received', 'Given']);
            $table->string('category');
            $table->decimal('amount', 12, 2);
            $table->enum('payment_mode', ['Cash', 'UPI', 'Bank'])->default('Cash');
            $table->text('receipt_url')->nullable();
            $table->text('description')->nullable();
            $table->foreignUuid('recorded_by')->constrained('users');
            $table->timestamps();
        });

        Schema::create('notifications', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('recipient_profile_id')->constrained('users')->cascadeOnDelete();
            $table->string('title');
            $table->text('message');
            $table->enum('type', [
                'booking_assignment',
                'booking_update',
                'leave_decision',
                'salary_payment',
                'advance_decision',
                'rules_update',
                'task_assignment',
                'expense_decision',
            ]);
            $table->string('related_entity_type')->nullable();
            $table->uuid('related_entity_id')->nullable();
            $table->boolean('is_read')->default(false);
            $table->timestamp('read_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('notifications');
        Schema::dropIfExists('daily_book_entries');
        Schema::dropIfExists('employee_expenses');
        Schema::dropIfExists('app_settings');
        Schema::dropIfExists('rule_acceptances');
        Schema::dropIfExists('rules_policies');
        Schema::dropIfExists('off_season_tasks');
        Schema::dropIfExists('uniform_fines');
        Schema::dropIfExists('petrol_allowances');
        Schema::dropIfExists('monthly_leave_balances');
        Schema::dropIfExists('leave_requests');
        Schema::dropIfExists('advance_recoveries');
        Schema::dropIfExists('salary_transactions');
        Schema::dropIfExists('salary_payments');
        Schema::dropIfExists('advance_payments');
        Schema::dropIfExists('attendance_records');
        Schema::dropIfExists('booking_assignments');
        Schema::dropIfExists('bookings');
        Schema::dropIfExists('employees');
    }
};
