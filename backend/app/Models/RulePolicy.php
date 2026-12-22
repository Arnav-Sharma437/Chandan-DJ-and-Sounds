<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

class RulePolicy extends Model
{
    use HasUuids;

    protected $table = 'rules_policies';
    protected $keyType = 'string';
    public $incrementing = false;

    protected $fillable = [
        'rule_key',
        'category',
        'title_en',
        'title_hi',
        'content_en',
        'content_hi',
        'version',
        'is_active',
        'published_by',
    ];

    protected function casts(): array
    {
        return [
            'version' => 'integer',
            'is_active' => 'boolean',
        ];
    }
}
