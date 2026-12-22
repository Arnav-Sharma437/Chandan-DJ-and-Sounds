<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Employee extends Model
{
    use HasUuids;

    protected $keyType = 'string';
    public $incrementing = false;

    protected $fillable = [
        'profile_id',
        'employee_code',
        'full_name',
        'phone',
        'address',
        'photo_url',
        'employee_type',
        'monthly_salary',
        'daily_wage',
        'non_operational_daily_wage',
        'joining_date',
        'status',
    ];

    protected function casts(): array
    {
        return [
            'monthly_salary' => 'float',
            'daily_wage' => 'float',
            'non_operational_daily_wage' => 'float',
            'joining_date' => 'date:Y-m-d',
        ];
    }

    public function profile(): BelongsTo
    {
        return $this->belongsTo(User::class, 'profile_id');
    }
}
