<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Booking extends Model
{
    use HasUuids;

    protected $keyType = 'string';
    public $incrementing = false;

    protected $fillable = [
        'booking_code',
        'event_title',
        'client_name',
        'client_phone',
        'venue',
        'event_date',
        'start_time',
        'end_time',
        'package_type',
        'amount',
        'required_crew',
        'status',
        'items_to_carry',
        'notes',
        'created_by',
    ];

    protected function casts(): array
    {
        return [
            'amount' => 'float',
            'required_crew' => 'integer',
            'event_date' => 'date:Y-m-d',
        ];
    }

    public function assignments(): HasMany
    {
        return $this->hasMany(BookingAssignment::class, 'booking_id');
    }
}
