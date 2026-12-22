<?php

use Illuminate\Foundation\Application;
use Illuminate\Http\Request;

define('LARAVEL_START', microtime(true));

// Determine if the application is in maintenance mode...
if (file_exists($maintenance = __DIR__.'/../storage/framework/maintenance.php')) {
    require $maintenance;
}

// Register the Composer autoloader...
require __DIR__.'/../vendor/autoload.php';

// Support subdirectory deployment (e.g. /dev/chandan-dj/) when hosted under public_html/dev/chandan-dj/
if (isset($_SERVER['REQUEST_URI']) && str_starts_with($_SERVER['REQUEST_URI'], '/dev/chandan-dj')) {
    $stripped = substr($_SERVER['REQUEST_URI'], strlen('/dev/chandan-dj'));
    $_SERVER['REQUEST_URI'] = ($stripped === '' || $stripped[0] === '?') ? '/' . $stripped : $stripped;
}

// Bootstrap Laravel and handle the request...
/** @var Application $app */
$app = require_once __DIR__.'/../bootstrap/app.php';

$app->handleRequest(Request::capture());
