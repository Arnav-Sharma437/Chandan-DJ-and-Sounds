<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class LeaveRequest extends Model
{
    use HasUuids;

    protected $keyType = 'string';
    public $incrementing = false;

    protected $fillable = [
        'employee_id',
        'leave_type',
        'from_date',
        'to_date',
        'days_count',
        'is_paid_leave',
        'notified_owner_by_phone',
        'is_event_day_conflict',
        'is_peak_season',
        'reason',
        'status',
        'reviewed_by',
        'reviewed_at',
        'admin_remarks',
    ];

    protected function casts(): array
    {
        return [
            'from_date' => 'date:Y-m-d',
            'to_date' => 'date:Y-m-d',
            'days_count' => 'float',
            'is_paid_leave' => 'boolean',
            'notified_owner_by_phone' => 'boolean',
            'is_event_day_conflict' => 'boolean',
            'is_peak_season' => 'boolean',
            'reviewed_at' => 'datetime',
        ];
    }

    public function employee(): BelongsTo
    {
        return $this->belongsTo(Employee::class, 'employee_id');
    }
}
