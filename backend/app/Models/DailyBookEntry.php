<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

class DailyBookEntry extends Model
{
    use HasUuids;

    protected $keyType = 'string';
    public $incrementing = false;

    protected $fillable = [
        'entry_date',
        'entry_type',
        'payment_direction',
        'category',
        'amount',
        'payment_mode',
        'receipt_url',
        'description',
        'recorded_by',
    ];

    protected function casts(): array
    {
        return [
            'entry_date' => 'date:Y-m-d',
            'amount' => 'float',
        ];
    }
}
