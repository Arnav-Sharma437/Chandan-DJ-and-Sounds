<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PetrolAllowance extends Model
{
    use HasUuids;

    protected $keyType = 'string';
    public $incrementing = false;

    protected $fillable = [
        'employee_id',
        'allowance_date',
        'brought_bike',
        'is_qualifying_day',
        'amount',
        'notes',
        'managed_by',
    ];

    protected function casts(): array
    {
        return [
            'allowance_date' => 'date:Y-m-d',
            'brought_bike' => 'boolean',
            'is_qualifying_day' => 'boolean',
            'amount' => 'float',
        ];
    }

    public function employee(): BelongsTo
    {
        return $this->belongsTo(Employee::class, 'employee_id');
    }
}
