<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AttendanceRecord extends Model
{
    use HasUuids;

    protected $keyType = 'string';
    public $incrementing = false;

    protected $fillable = [
        'employee_id',
        'attendance_date',
        'duty_slot',
        'status',
        'work_mode',
        'daily_earning',
        'bike_brought',
        'check_in_time',
        'check_out_time',
        'check_in_lat',
        'check_in_lng',
        'check_in_location_status',
        'check_out_lat',
        'check_out_lng',
        'check_out_location_status',
        'booking_id',
        'marked_by',
        'corrected_by',
        'corrected_at',
        'remarks',
    ];

    protected function casts(): array
    {
        return [
            'attendance_date' => 'date:Y-m-d',
            'daily_earning' => 'float',
            'bike_brought' => 'boolean',
            'check_in_time' => 'datetime',
            'check_out_time' => 'datetime',
            'corrected_at' => 'datetime',
            'check_in_lat' => 'float',
            'check_in_lng' => 'float',
            'check_out_lat' => 'float',
            'check_out_lng' => 'float',
        ];
    }

    public function employee(): BelongsTo
    {
        return $this->belongsTo(Employee::class, 'employee_id');
    }

    public function booking(): BelongsTo
    {
        return $this->belongsTo(Booking::class, 'booking_id');
    }
}
