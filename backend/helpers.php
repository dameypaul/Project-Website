<?php
/**
 * helpers.php
 * Shared code for every endpoint: secure sessions, JSON input/output,
 * CSRF protection, and the validation rules (mirrors js/validation.js).
 */

declare(strict_types=1);

const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_BYTES  = 72; // bcrypt (PASSWORD_DEFAULT) ignores anything past 72 bytes

/* ---------- Sessions ---------- */

function start_secure_session(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }

    $isHttps = !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off';

    session_name('SPI_SESSID');
    session_set_cookie_params([
        'lifetime' => 0,         // ends when the browser closes
        'path'     => '/',
        'secure'   => $isHttps,  // cookie only sent over HTTPS when the site uses HTTPS
        'httponly' => true,      // JavaScript cannot read the cookie
        'samesite' => 'Lax',     // not sent on cross-site POST requests
    ]);
    session_start();
}

function current_user(): ?array
{
    return $_SESSION['user'] ?? null;
}

// Use this at the top of any future endpoint that returns private student data.
// Guests are rejected here, so the restriction is enforced on the server too.
function require_student(): array
{
    $user = current_user();
    if ($user === null || ($user['role'] ?? '') !== 'student') {
        json_response(['success' => false, 'message' => 'Please log in with a student account.'], 401);
    }
    return $user;
}

/* ---------- JSON input / output ---------- */

function json_response(array $data, int $status = 200): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function read_json_body(): array
{
    $contentType = $_SERVER['CONTENT_TYPE'] ?? '';
    if (stripos($contentType, 'application/json') === false) {
        json_response(['success' => false, 'message' => 'Requests must be sent as JSON.'], 415);
    }

    $raw = file_get_contents('php://input', false, null, 0, 20000);
    $data = json_decode($raw === false ? '' : $raw, true);

    if (!is_array($data)) {
        json_response(['success' => false, 'message' => 'Invalid request.'], 400);
    }
    return $data;
}

/**
 * Call first in every endpoint. Sets headers, enforces the HTTP method,
 * starts the session, checks the CSRF token on POST, and returns the JSON body.
 */
function api_init(string $method): array
{
    header('Content-Type: application/json; charset=utf-8');
    header('X-Content-Type-Options: nosniff');
    header('Cache-Control: no-store');

    if (($_SERVER['REQUEST_METHOD'] ?? '') !== $method) {
        header('Allow: ' . $method);
        json_response(['success' => false, 'message' => 'Method not allowed.'], 405);
    }

    start_secure_session();

    if ($method === 'POST') {
        verify_csrf();
        return read_json_body();
    }
    return [];
}

/* ---------- CSRF ---------- */

function csrf_token(): string
{
    if (empty($_SESSION['csrf'])) {
        $_SESSION['csrf'] = bin2hex(random_bytes(32));
    }
    return $_SESSION['csrf'];
}

function rotate_csrf_token(): string
{
    $_SESSION['csrf'] = bin2hex(random_bytes(32));
    return $_SESSION['csrf'];
}

function verify_csrf(): void
{
    $sent  = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
    $known = $_SESSION['csrf'] ?? '';

    if ($known === '' || !is_string($sent) || !hash_equals($known, $sent)) {
        json_response(['success' => false, 'message' => 'Your session expired. Please try again.'], 403);
    }
}

/* ---------- Input cleaning and validation ---------- */

// Trims strings. Anything that is not a string becomes ''.
function clean_string(mixed $value): string
{
    return is_string($value) ? trim($value) : '';
}

// Passwords are never trimmed. Spaces can be part of them.
function raw_password(mixed $value): string
{
    return is_string($value) ? $value : '';
}

// Returns a list of problems. An empty list means the password is valid.
function validate_password(string $password): array
{
    $errors = [];

    if (mb_strlen($password, 'UTF-8') < MIN_PASSWORD_LENGTH) {
        $errors[] = 'Password must be at least ' . MIN_PASSWORD_LENGTH . ' characters long.';
    }
    // A special character is anything that is not a letter, digit, or whitespace.
    if (!preg_match('/[^\p{L}\p{N}\s]/u', $password)) {
        $errors[] = 'Password must contain at least one special character (e.g. !@#$%^&*).';
    }
    if (strlen($password) > MAX_PASSWORD_BYTES) {
        $errors[] = 'Password must be no longer than ' . MAX_PASSWORD_BYTES . ' bytes.';
    }
    return $errors;
}

function validate_student_id(string $studentId): string
{
    return preg_match('/^[A-Za-z0-9-]{3,30}$/', $studentId)
        ? ''
        : 'Student ID must be 3 to 30 characters: letters, numbers, or hyphens.';
}

function validate_full_name(string $name): string
{
    $length = mb_strlen($name, 'UTF-8');
    return ($length >= 2 && $length <= 100)
        ? ''
        : 'Full name must be between 2 and 100 characters.';
}

function validate_email(string $email): string
{
    return (strlen($email) <= 150 && filter_var($email, FILTER_VALIDATE_EMAIL) !== false)
        ? ''
        : 'Please enter a valid email address.';
}
