<?php
/**
 * register.php
 * POST JSON: { fullName, studentId, email, password, confirmPassword }
 */

declare(strict_types=1);

require_once __DIR__ . '/db.php';

$input = api_init('POST');

$fullName        = clean_string($input['fullName'] ?? null);
$studentId       = clean_string($input['studentId'] ?? null);
$email           = strtolower(clean_string($input['email'] ?? null));
$password        = raw_password($input['password'] ?? null);
$confirmPassword = raw_password($input['confirmPassword'] ?? null);

/* ---------- Validate (same rules as js/validation.js) ---------- */

if ($fullName === '' || $studentId === '' || $email === '' || $password === '' || $confirmPassword === '') {
    json_response(['success' => false, 'message' => 'Please fill in all fields.'], 422);
}

$errors = [];

if (($message = validate_full_name($fullName)) !== '') {
    $errors['fullName'] = $message;
}
if (($message = validate_student_id($studentId)) !== '') {
    $errors['studentId'] = $message;
}
if (($message = validate_email($email)) !== '') {
    $errors['email'] = $message;
}
if ($passwordErrors = validate_password($password)) {
    $errors['password'] = implode(' ', $passwordErrors);
}
if ($password !== $confirmPassword) {
    $errors['confirmPassword'] = 'Passwords do not match.';
}

if ($errors) {
    json_response([
        'success' => false,
        'message' => reset($errors),
        'errors'  => $errors,
    ], 422);
}

/* ---------- Save ---------- */

// password_hash() adds its own random salt. Only the hash is stored, never the password.
$passwordHash = password_hash($password, PASSWORD_DEFAULT);

try {
    $stmt = db()->prepare(
        'INSERT INTO users (student_id, full_name, email, password_hash)
         VALUES (:student_id, :full_name, :email, :password_hash)'
    );
    $stmt->execute([
        ':student_id'    => $studentId,
        ':full_name'     => $fullName,
        ':email'         => $email,
        ':password_hash' => $passwordHash,
    ]);
} catch (PDOException $e) {
    // 23000 = unique constraint violation (Student ID or email already used).
    // Relying on the database constraint avoids a race between "check" and "insert".
    if ($e->getCode() === '23000') {
        json_response([
            'success' => false,
            'message' => 'An account with that Student ID or email already exists.',
        ], 409);
    }

    error_log('Registration failed: ' . $e->getMessage());
    json_response(['success' => false, 'message' => 'Could not create your account. Please try again.'], 500);
}

json_response(['success' => true, 'message' => 'Account created. You can now log in.'], 201);
