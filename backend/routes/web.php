<?php

use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Route;

Route::get('/{any?}', function () {
    $spaIndex = public_path('index.html');
    if (File::exists($spaIndex)) {
        return response()->file($spaIndex);
    }

    return response()->json([
        'app' => 'Chandan DJ & Sounds API',
        'status' => 'ok',
    ]);
})->where('any', '^(?!api|storage|up).*$');
