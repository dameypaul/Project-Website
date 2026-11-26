<?php
/**
 * login.php
 * POST JSON: { studentId, password }
 */

declare(strict_types=1);

require_once __DIR__ . '/db.php';

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_SECONDS     = 300;

$input = api_init('POST');

// Basic brute-force slowdown. This is tracked per browser session only,
// so also add IP-based rate limiting at the web server for real protection.
if (($_SESSION['login_locked_until'] ?? 0) > time()) {
    $wait = (int) ceil(($_SESSION['login_locked_until'] - time()) / 60);
    json_response([
        'success' => false,
        'message' => "Too many failed attempts. Try again in about {$wait} minute(s).",
    ], 429);
}

$studentId = clean_string($input['studentId'] ?? null);
$password  = raw_password($input['password'] ?? null);

/* ---------- Validate (same rules as js/validation.js) ---------- */

if ($studentId === '' || $password === '') {
    json_response(['success' => false, 'message' => 'Please fill in all fields.'], 422);
}
if (($message = validate_student_id($studentId)) !== '') {
    json_response(['success' => false, 'message' => $message], 422);
}
if ($passwordErrors = validate_password($password)) {
    json_response(['success' => false, 'message' => implode(' ', $passwordErrors)], 422);
}

/* ---------- Look up the student (prepared statement) ---------- */

try {
    $stmt = db()->prepare(
        'SELECT id, student_id, full_name, password_hash
         FROM users
         WHERE student_id = :student_id
         LIMIT 1'
    );
    $stmt->execute([':student_id' => $studentId]);
    $user = $stmt->fetch();

    if ($user) {
        $passwordOk = password_verify($password, $user['password_hash']);
    } else {
        // Do comparable work when the ID doesn't exist, so response time
        // doesn't reveal which Student IDs are registered.
        password_hash($password, PASSWORD_DEFAULT);
        $passwordOk = false;
    }

    if (!$passwordOk) {
        $_SESSION['login_failures'] = ($_SESSION['login_failures'] ?? 0) + 1;

        if ($_SESSION['login_failures'] >= MAX_FAILED_ATTEMPTS) {
            $_SESSION['login_locked_until'] = time() + LOCKOUT_SECONDS;
            $_SESSION['login_failures'] = 0;
        }

        json_response(['success' => false, 'message' => 'Incorrect Student ID or password.'], 401);
    }

    // Upgrade the stored hash if PHP's default algorithm or cost has changed since it was saved
    if (password_needs_rehash($user['password_hash'], PASSWORD_DEFAULT)) {
        $update = db()->prepare('UPDATE users SET password_hash = :hash WHERE id = :id');
        $update->execute([
            ':hash' => password_hash($password, PASSWORD_DEFAULT),
            ':id'   => $user['id'],
        ]);
    }
} catch (PDOException $e) {
    error_log('Login query failed: ' . $e->getMessage());
    json_response(['success' => false, 'message' => 'Could not log in. Please try again.'], 500);
}

/* ---------- Success: start the authenticated session ---------- */

session_regenerate_id(true); // new session ID after login prevents session fixation
unset($_SESSION['login_failures'], $_SESSION['login_locked_until']);

$_SESSION['user'] = [
    'id'        => (int) $user['id'],
    'studentId' => $user['student_id'],
    'fullName'  => $user['full_name'],
    'role'      => 'student',
];

json_response([
    'success'   => true,
    'message'   => 'Logged in successfully.',
    'user'      => [
        'studentId' => $user['student_id'],
        'fullName'  => $user['full_name'],
        'role'      => 'student',
    ],
    'csrfToken' => rotate_csrf_token(),
]);
