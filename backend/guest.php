<?php
/**
 * guest.php
 * POST: starts a restricted guest session (no database access needed).
 * Guests have role "guest". Endpoints that return private data must call
 * require_student() from helpers.php so guests are blocked on the server.
 */

declare(strict_types=1);

require_once __DIR__ . '/helpers.php';

api_init('POST');

session_regenerate_id(true);

$_SESSION['user'] = [
    'id'        => null,
    'studentId' => '',
    'fullName'  => 'Guest',
    'role'      => 'guest',
];

json_response([
    'success'   => true,
    'message'   => 'Guest session started.',
    'user'      => ['studentId' => '', 'fullName' => 'Guest', 'role' => 'guest'],
    'csrfToken' => rotate_csrf_token(),
]);
