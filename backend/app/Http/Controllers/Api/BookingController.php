<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\BookingAssignment;
use App\Models\Employee;
use App\Models\Notification;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class BookingController extends Controller
{
    public function index(): JsonResponse
    {
        $bookings = Booking::with(['assignments.employee:id,profile_id,full_name,phone'])
            ->orderByDesc('event_date')
            ->get();

        return response()->json(['bookings' => $bookings]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'event_title' => ['required', 'string', 'max:255'],
            'client_name' => ['required', 'string', 'max:255'],
            'client_phone' => ['required', 'string', 'max:20'],
            'venue' => ['required', 'string'],
            'event_date' => ['required', 'date'],
            'start_time' => ['required', 'string'],
            'end_time' => ['required', 'string'],
            'package_type' => ['required', 'string'],
            'amount' => ['required', 'numeric', 'min:0'],
            'required_crew' => ['required', 'integer', 'min:1'],
            'status' => ['required', 'in:Crew Pending,Confirmed,In Progress,Completed,Cancelled'],
            'items_to_carry' => ['nullable', 'string'],
            'notes' => ['nullable', 'string'],
        ]);

        $booking = Booking::create([
            ...$validated,
            'booking_code' => 'BK-' . strtoupper(Str::random(6)),
            'created_by' => $request->user()->id,
        ]);

        return response()->json(['booking' => $booking->load('assignments.employee:id,profile_id,full_name,phone')], 201);
    }

    public function update(Request $request, string $id): JsonResponse
    {
        $booking = Booking::with('assignments.employee:id,profile_id')->findOrFail($id);

        $validated = $request->validate([
            'event_title' => ['sometimes', 'required', 'string', 'max:255'],
            'client_name' => ['sometimes', 'required', 'string', 'max:255'],
            'client_phone' => ['sometimes', 'required', 'string', 'max:20'],
            'venue' => ['sometimes', 'required', 'string'],
            'event_date' => ['sometimes', 'required', 'date'],
            'start_time' => ['sometimes', 'required', 'string'],
            'end_time' => ['sometimes', 'required', 'string'],
            'package_type' => ['sometimes', 'required', 'string'],
            'amount' => ['sometimes', 'required', 'numeric', 'min:0'],
            'required_crew' => ['sometimes', 'required', 'integer', 'min:1'],
            'status' => ['sometimes', 'required', 'in:Crew Pending,Confirmed,In Progress,Completed,Cancelled'],
            'items_to_carry' => ['nullable', 'string'],
            'notes' => ['nullable', 'string'],
        ]);

        $booking->update($validated);

        foreach ($booking->assignments as $assignment) {
            if ($assignment->employee?->profile_id) {
                Notification::create([
                    'recipient_profile_id' => $assignment->employee->profile_id,
                    'title' => "Booking Updated: {$booking->event_title}",
                    'message' => "{$booking->venue} on {$booking->event_date->toDateString()} ({$booking->start_time}–{$booking->end_time}) — Status: {$booking->status}.",
                    'type' => 'booking_update',
                    'related_entity_type' => 'booking',
                    'related_entity_id' => $booking->id,
                ]);
            }
        }

        return response()->json(['booking' => $booking->fresh()->load('assignments.employee:id,profile_id,full_name,phone')]);
    }

    public function assignEmployee(Request $request, string $id): JsonResponse
    {
        $booking = Booking::findOrFail($id);
        $validated = $request->validate([
            'employee_id' => ['required', 'uuid', 'exists:employees,id'],
        ]);

        $emp = Employee::findOrFail($validated['employee_id']);
        if ($emp->status !== 'Active') {
            return response()->json(['message' => 'Only active employees can be assigned.'], 422);
        }

        if (BookingAssignment::where('booking_id', $booking->id)->where('employee_id', $emp->id)->exists()) {
            return response()->json(['message' => "{$emp->full_name} is already assigned to this booking."], 422);
        }

        $assignment = BookingAssignment::create([
            'booking_id' => $booking->id,
            'employee_id' => $emp->id,
            'assigned_by' => $request->user()->id,
            'assigned_at' => now(),
        ]);

        $crewCount = BookingAssignment::where('booking_id', $booking->id)->count();
        if (in_array($booking->status, ['Crew Pending', 'Confirmed'], true)) {
            $booking->update([
                'status' => $crewCount >= $booking->required_crew ? 'Confirmed' : 'Crew Pending',
            ]);
        }

        if ($emp->profile_id) {
            Notification::create([
                'recipient_profile_id' => $emp->profile_id,
                'title' => "New Booking Assigned: {$booking->event_title}",
                'message' => "You have been assigned to {$booking->venue} on {$booking->event_date->toDateString()} ({$booking->start_time}–{$booking->end_time}).",
                'type' => 'booking_assignment',
                'related_entity_type' => 'booking',
                'related_entity_id' => $booking->id,
            ]);
        }

        return response()->json(['assignment' => $assignment], 201);
    }

    public function removeAssignment(string $assignmentId): JsonResponse
    {
        $assignment = BookingAssignment::with(['booking', 'employee'])->findOrFail($assignmentId);
        $booking = $assignment->booking;
        $emp = $assignment->employee;

        $assignment->delete();

        if ($booking && in_array($booking->status, ['Crew Pending', 'Confirmed'], true)) {
            $crewCount = BookingAssignment::where('booking_id', $booking->id)->count();
            $booking->update([
                'status' => $crewCount >= $booking->required_crew ? 'Confirmed' : 'Crew Pending',
            ]);
        }

        if ($emp?->profile_id && $booking) {
            Notification::create([
                'recipient_profile_id' => $emp->profile_id,
                'title' => "Booking Assignment Updated: {$booking->event_title}",
                'message' => "Your assignment for {$booking->venue} on {$booking->event_date->toDateString()} has been removed.",
                'type' => 'booking_assignment',
                'related_entity_type' => 'booking',
                'related_entity_id' => $booking->id,
            ]);
        }

        return response()->json(['message' => 'Assignment removed.']);
    }

    /**
     * Privacy-safe employee endpoint: NEVER exposes client_name, client_phone, amount, package_type, or admin notes.
     */
    public function myAssignedBookings(Request $request): JsonResponse
    {
        $emp = Employee::where('profile_id', $request->user()->id)->firstOrFail();

        $rows = BookingAssignment::with('booking:id,event_date,venue,start_time,end_time,items_to_carry')
            ->where('employee_id', $emp->id)
            ->get()
            ->filter(fn ($a) => $a->booking !== null)
            ->map(fn ($a) => [
                'assignment_id' => $a->id,
                'booking_id' => $a->booking->id,
                'event_date' => $a->booking->event_date->toDateString(),
                'venue' => $a->booking->venue,
                'start_time' => $a->booking->start_time,
                'end_time' => $a->booking->end_time,
                'items_to_carry' => $a->booking->items_to_carry,
                'assigned_at' => $a->assigned_at->toIso8601String(),
            ])
            ->sortBy('event_date')
            ->values();

        return response()->json(['bookings' => $rows]);
    }
}
