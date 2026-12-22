<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class SalaryPayment extends Model
{
    use HasUuids;

    protected $keyType = 'string';
    public $incrementing = false;

    protected $fillable = [
        'employee_id',
        'salary_month',
        'employee_type_snapshot',
        'base_rate_snapshot',
        'working_days',
        'daily_earnings_total',
        'night_duty_payment',
        'petrol_allowance',
        'approved_expenses_total',
        'advance_deduction',
        'fine_deduction',
        'final_salary',
        'paid_amount',
        'pending_amount',
        'status',
        'remarks',
        'processed_by',
    ];

    protected function casts(): array
    {
        return [
            'salary_month' => 'date:Y-m-d',
            'base_rate_snapshot' => 'float',
            'working_days' => 'float',
            'daily_earnings_total' => 'float',
            'night_duty_payment' => 'float',
            'petrol_allowance' => 'float',
            'approved_expenses_total' => 'float',
            'advance_deduction' => 'float',
            'fine_deduction' => 'float',
            'final_salary' => 'float',
            'paid_amount' => 'float',
            'pending_amount' => 'float',
        ];
    }

    public function employee(): BelongsTo
    {
        return $this->belongsTo(Employee::class, 'employee_id');
    }

    public function transactions(): HasMany
    {
        return $this->hasMany(SalaryTransaction::class, 'salary_payment_id');
    }
}
