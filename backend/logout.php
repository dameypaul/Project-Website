<?php
/**
 * logout.php
 * POST: ends the current session (student or guest).
 */

declare(strict_types=1);

require_once __DIR__ . '/helpers.php';

api_init('POST');

$_SESSION = [];

// Remove the session cookie from the browser too
if (ini_get('session.use_cookies')) {
    $params = session_get_cookie_params();
    setcookie(session_name(), '', [
        'expires'  => time() - 42000,
        'path'     => $params['path'],
        'domain'   => $params['domain'],
        'secure'   => $params['secure'],
        'httponly' => $params['httponly'],
        'samesite' => $params['samesite'] ?? 'Lax',
    ]);
}

session_destroy();

json_response(['success' => true, 'message' => 'Logged out.']);
