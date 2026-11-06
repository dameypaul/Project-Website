<?php
/**
 * db.php
 * PDO connection for MySQL / MariaDB.
 *
 * Settings come from environment variables when set, otherwise from the
 * defaults below. Change the defaults (or set DB_HOST, DB_PORT, DB_NAME,
 * DB_USER, DB_PASS) to match your server. In production, use a database
 * user with only SELECT / INSERT / UPDATE rights on this database.
 */

declare(strict_types=1);

require_once __DIR__ . '/helpers.php';

function db(): PDO
{
    static $pdo = null;

    if ($pdo instanceof PDO) {
        return $pdo;
    }

    $host = getenv('DB_HOST') ?: '127.0.0.1';
    $port = getenv('DB_PORT') ?: '3306';
    $name = getenv('DB_NAME') ?: 'student_portal';
    $user = getenv('DB_USER') ?: 'root';
    $pass = getenv('DB_PASS') !== false ? getenv('DB_PASS') : '';

    $dsn = "mysql:host={$host};port={$port};dbname={$name};charset=utf8mb4";

    try {
        $pdo = new PDO($dsn, $user, $pass, [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES   => false, // real prepared statements
        ]);
    } catch (PDOException $e) {
        // Log the real reason on the server. Never send it to the browser.
        error_log('Database connection failed: ' . $e->getMessage());
        json_response(['success' => false, 'message' => 'The service is temporarily unavailable.'], 500);
    }

    return $pdo;
}
