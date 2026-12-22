<?php

use App\Http\Controllers\Api\AttendanceController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\BookingController;
use App\Http\Controllers\Api\EmployeeController;
use App\Http\Controllers\Api\FinanceController;
use App\Http\Controllers\Api\HrOperationsController;
use App\Http\Controllers\Api\TeamAndComplianceController;
use Illuminate\Support\Facades\Route;

// Public routes (Rules-first & login)
Route::get('/rules/public', [AuthController::class, 'publicRules']);
Route::post('/auth/admin/login', [AuthController::class, 'loginAdmin']);
Route::post('/auth/employee/login', [AuthController::class, 'loginEmployee']);

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/auth/me', [AuthController::class, 'me']);
    Route::post('/auth/logout', [AuthController::class, 'logout']);

    // Shared authenticated endpoints (scoped inside controller by role)
    Route::get('/staff-directory', [EmployeeController::class, 'directory']);
    Route::get('/attendance', [AttendanceController::class, 'index']);
    Route::get('/advances', [FinanceController::class, 'advancesIndex']);
    Route::get('/salaries', [FinanceController::class, 'salariesIndex']);
    Route::get('/leaves', [HrOperationsController::class, 'leavesIndex']);
    Route::get('/petrol', [HrOperationsController::class, 'petrolIndex']);
    Route::get('/fines', [HrOperationsController::class, 'finesIndex']);
    Route::get('/expenses', [HrOperationsController::class, 'expensesIndex']);

    // Shared Tasks (anyone can view & add)
    Route::get('/tasks', [TeamAndComplianceController::class, 'tasksIndex']);
    Route::post('/tasks', [TeamAndComplianceController::class, 'tasksStore']);
    Route::patch('/tasks/{id}/status', [TeamAndComplianceController::class, 'tasksUpdateStatus']);

    // Rules, Notifications & Settings
    Route::get('/rules', [TeamAndComplianceController::class, 'rulesIndex']);
    Route::get('/notifications', [TeamAndComplianceController::class, 'notificationsIndex']);
    Route::patch('/notifications/{id}/read', [TeamAndComplianceController::class, 'markNotificationRead']);
    Route::post('/notifications/read-all', [TeamAndComplianceController::class, 'markAllNotificationsRead']);
    Route::get('/settings', [TeamAndComplianceController::class, 'settingsShow']);

    // Employee-only self-service routes
    Route::prefix('employee')->group(function () {
        Route::post('/profile', [EmployeeController::class, 'updateMyProfile']);
        Route::post('/attendance/check-in', [AttendanceController::class, 'employeeCheckIn']);
        Route::post('/attendance/{id}/check-out', [AttendanceController::class, 'employeeCheckOut']);
        Route::post('/attendance/{id}/add-night', [AttendanceController::class, 'employeeAddNightDuty']);
        Route::get('/bookings', [BookingController::class, 'myAssignedBookings']);
        Route::post('/advances', [FinanceController::class, 'employeeSubmitAdvance']);
        Route::post('/leaves', [HrOperationsController::class, 'employeeSubmitLeave']);
        Route::post('/expenses', [HrOperationsController::class, 'employeeSubmitExpense']);
        Route::post('/rules/accept', [TeamAndComplianceController::class, 'employeeAcceptRules']);
    });

    // Admin-only routes
    Route::middleware('admin')->prefix('admin')->group(function () {
        Route::get('/dashboard', [TeamAndComplianceController::class, 'adminDashboardSummary']);

        Route::get('/employees', [EmployeeController::class, 'index']);
        Route::post('/employees', [EmployeeController::class, 'store']);
        Route::get('/employees/{id}', [EmployeeController::class, 'show']);
        Route::post('/employees/{id}', [EmployeeController::class, 'update']);

        Route::post('/attendance', [AttendanceController::class, 'adminStore']);
        Route::patch('/attendance/{id}', [AttendanceController::class, 'adminUpdate']);

        Route::get('/bookings', [BookingController::class, 'index']);
        Route::post('/bookings', [BookingController::class, 'store']);
        Route::patch('/bookings/{id}', [BookingController::class, 'update']);
        Route::post('/bookings/{id}/assign', [BookingController::class, 'assignEmployee']);
        Route::delete('/bookings/assignments/{assignmentId}', [BookingController::class, 'removeAssignment']);

        Route::post('/advances/direct', [FinanceController::class, 'adminDirectAdvance']);
        Route::patch('/advances/{id}/review', [FinanceController::class, 'adminReviewAdvance']);
        Route::post('/advances/{id}/recover', [FinanceController::class, 'adminRecordRecovery']);

        Route::post('/salaries', [FinanceController::class, 'adminStoreSalary']);
        Route::patch('/salaries/{id}', [FinanceController::class, 'adminUpdateSalary']);
        Route::post('/salaries/{id}/transactions', [FinanceController::class, 'adminRecordTransaction']);

        Route::patch('/leaves/{id}/review', [HrOperationsController::class, 'adminReviewLeave']);
        Route::post('/petrol', [HrOperationsController::class, 'adminStorePetrol']);
        Route::post('/fines', [HrOperationsController::class, 'adminStoreFine']);
        Route::patch('/fines/{id}', [HrOperationsController::class, 'adminUpdateFineStatus']);
        Route::patch('/expenses/{id}/review', [HrOperationsController::class, 'adminReviewExpense']);

        Route::get('/daily-book', [HrOperationsController::class, 'dailyBookIndex']);
        Route::post('/daily-book', [HrOperationsController::class, 'adminStoreDailyBook']);
        Route::delete('/daily-book/{id}', [HrOperationsController::class, 'adminDeleteDailyBook']);

        Route::post('/rules/publish', [TeamAndComplianceController::class, 'adminPublishRulesVersion']);
        Route::patch('/settings', [TeamAndComplianceController::class, 'adminUpdateSettings']);
    });
});
