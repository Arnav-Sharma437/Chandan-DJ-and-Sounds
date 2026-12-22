<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

class AdvanceRecovery extends Model
{
    use HasUuids;

    protected $keyType = 'string';
    public $incrementing = false;

    protected $fillable = [
        'advance_id',
        'employee_id',
        'salary_payment_id',
        'recovered_amount',
        'recovery_date',
        'notes',
        'recorded_by',
    ];

    protected function casts(): array
    {
        return [
            'recovered_amount' => 'float',
            'recovery_date' => 'date:Y-m-d',
        ];
    }
}
