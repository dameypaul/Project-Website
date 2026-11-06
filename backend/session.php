<?php
/**
 * session.php
 * GET: tells the frontend whether a session already exists and hands out the
 * CSRF token it must send with every POST request.
 */

declare(strict_types=1);

require_once __DIR__ . '/helpers.php';

api_init('GET');

$user = current_user();

json_response([
    'success'       => true,
    'authenticated' => $user !== null,
    'user'          => $user === null ? null : [
        'studentId' => $user['studentId'],
        'fullName'  => $user['fullName'],
        'role'      => $user['role'],
    ],
    'csrfToken'     => csrf_token(),
]);
