<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class AdvancePayment extends Model
{
    use HasUuids;

    protected $keyType = 'string';
    public $incrementing = false;

    protected $fillable = [
        'employee_id',
        'requested_amount',
        'approved_amount',
        'recovered_amount',
        'advance_date',
        'reason',
        'entry_source',
        'status',
        'approved_by',
        'approved_at',
        'admin_remarks',
        'created_by',
    ];

    protected function casts(): array
    {
        return [
            'requested_amount' => 'float',
            'approved_amount' => 'float',
            'recovered_amount' => 'float',
            'advance_date' => 'date:Y-m-d',
            'approved_at' => 'datetime',
        ];
    }

    public function employee(): BelongsTo
    {
        return $this->belongsTo(Employee::class, 'employee_id');
    }

    public function recoveries(): HasMany
    {
        return $this->hasMany(AdvanceRecovery::class, 'advance_id');
    }
}
