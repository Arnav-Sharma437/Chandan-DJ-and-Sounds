<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MonthlyLeaveBalance extends Model
{
    use HasUuids;

    protected $keyType = 'string';
    public $incrementing = false;

    protected $fillable = [
        'employee_id',
        'leave_month',
        'allocated_paid_leaves',
        'used_paid_leaves',
        'expired_leaves',
    ];

    protected function casts(): array
    {
        return [
            'leave_month' => 'date:Y-m-d',
            'allocated_paid_leaves' => 'integer',
            'used_paid_leaves' => 'integer',
            'expired_leaves' => 'integer',
        ];
    }

    public function employee(): BelongsTo
    {
        return $this->belongsTo(Employee::class, 'employee_id');
    }
}
