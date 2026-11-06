<?php
/**
 * forgot.php
 * POST JSON: { identifier }  (a Student ID or an email)
 *
 * Creates a one-hour reset token and emails the link. Only a SHA-256 hash of
 * the token is stored, so a database leak doesn't expose usable links.
 *
 * The response is identical whether or not an account matches, so this form
 * can't be used to find out which IDs or emails are registered.
 *
 * NOT INCLUDED: the page the emailed link opens (e.g. ResetPassword.html plus
 * a backend script that checks the token and saves a new password).
 */

declare(strict_types=1);

require_once __DIR__ . '/db.php';

const RESET_COOLDOWN_SECONDS = 60;

$input = api_init('POST');

$identifier = clean_string($input['identifier'] ?? null);

if ($identifier === '' || strlen($identifier) > 150) {
    json_response(['success' => false, 'message' => 'Please enter your Student ID or email.'], 422);
}

// One request per minute per browser session, to limit email spam
if (($_SESSION['reset_last_request'] ?? 0) > time() - RESET_COOLDOWN_SECONDS) {
    json_response(['success' => false, 'message' => 'Please wait a minute before trying again.'], 429);
}
$_SESSION['reset_last_request'] = time();

$genericResponse = [
    'success' => true,
    'message' => 'If an account matches that Student ID or email, a password reset link has been sent.',
];

try {
    $stmt = db()->prepare(
        'SELECT id, email, full_name
         FROM users
         WHERE student_id = :student_id OR email = :email
         LIMIT 1'
    );
    $stmt->execute([
        ':student_id' => $identifier,
        ':email'      => strtolower($identifier),
    ]);
    $user = $stmt->fetch();

    if ($user) {
        $token     = bin2hex(random_bytes(32));
        $tokenHash = hash('sha256', $token);

        // Cancel any earlier unused links for this student
        $cancel = db()->prepare(
            'UPDATE password_resets SET used_at = NOW()
             WHERE user_id = :user_id AND used_at IS NULL'
        );
        $cancel->execute([':user_id' => $user['id']]);

        $insert = db()->prepare(
            'INSERT INTO password_resets (user_id, token_hash, expires_at)
             VALUES (:user_id, :token_hash, DATE_ADD(NOW(), INTERVAL 1 HOUR))'
        );
        $insert->execute([
            ':user_id'    => $user['id'],
            ':token_hash' => $tokenHash,
        ]);

        // Set APP_URL to your site's address. It is not taken from the request,
        // because the Host header can be forged.
        $baseUrl = rtrim(getenv('APP_URL') ?: 'http://localhost:8000', '/');
        $link    = $baseUrl . '/ResetPassword.html?token=' . $token;

        $body = "Hello {$user['full_name']},\r\n\r\n"
              . "We received a request to reset your St. Peregrine Institute Portal password.\r\n"
              . "Use this link within 1 hour:\r\n\r\n{$link}\r\n\r\n"
              . "If you didn't ask for this, you can ignore this email.\r\n";

        $sent = mail(
            $user['email'],
            'Reset your Student Portal password',
            $body,
            'From: no-reply@' . (parse_url($baseUrl, PHP_URL_HOST) ?: 'localhost')
        );

        if (!$sent) {
            error_log('Password reset email could not be sent for user id ' . $user['id']);
        }
    }
} catch (Throwable $e) {
    // Log it, but still return the generic answer so nothing leaks to the browser
    error_log('Forgot password failed: ' . $e->getMessage());
}

json_response($genericResponse);
