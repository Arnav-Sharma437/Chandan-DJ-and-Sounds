<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

class AppSetting extends Model
{
    use HasUuids;

    protected $keyType = 'string';
    public $incrementing = false;

    protected $fillable = [
        'singleton_key',
        'business_name',
        'business_phone',
        'petrol_allowance_per_day',
        'uniform_fine_amount',
        'monthly_paid_leave_limit',
        'salary_window_start_day',
        'salary_window_end_day',
        'is_peak_season',
        'current_rules_version',
        'updated_by',
    ];

    protected function casts(): array
    {
        return [
            'singleton_key' => 'boolean',
            'petrol_allowance_per_day' => 'float',
            'uniform_fine_amount' => 'float',
            'monthly_paid_leave_limit' => 'integer',
            'salary_window_start_day' => 'integer',
            'salary_window_end_day' => 'integer',
            'is_peak_season' => 'boolean',
            'current_rules_version' => 'integer',
        ];
    }
}
