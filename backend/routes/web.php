<?php

use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Route;

Route::get('/storage/{path}', function (string $path) {
    $baseDir = realpath(storage_path('app/public'));
    if (! $baseDir) {
        abort(404);
    }

    $fullPath = realpath($baseDir . DIRECTORY_SEPARATOR . str_replace(['/', '\\'], DIRECTORY_SEPARATOR, $path));
    if (! $fullPath || ! str_starts_with($fullPath, $baseDir . DIRECTORY_SEPARATOR) || ! is_file($fullPath)) {
        abort(404);
    }

    return response()->file($fullPath);
})->where('path', '.*');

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
