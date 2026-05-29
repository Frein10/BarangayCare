<?php
// ============================================================
//  api/auth.php  |  Login / Logout / Session check
// ============================================================
require_once 'config.php';
session_start();

$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? '';

// ── POST /api/auth.php?action=login ────────────────────────
if ($method === 'POST' && $action === 'login') {
    $body     = getBody();
    $username = trim($body['username'] ?? '');
    $password = trim($body['password'] ?? '');

    if (!$username || !$password) {
        respondError('Username and password required.');
    }

    $conn = getDB();
    $sql  = "SELECT u.user_id, u.username, u.full_name, u.password_hash,
                    u.status, r.role_name
             FROM Users u
             JOIN Roles r ON u.role_id = r.role_id
             WHERE u.username = ? AND u.is_deleted = 0";
    $user = fetchOne($conn, $sql, [$username]);

    if (!$user) {
        respondError('Invalid username or password.', 401);
    }

    if ($user['status'] !== 'active') {
        respondError('Account is ' . $user['status'] . '. Contact administrator.', 403);
    }

    // Verify password (use password_hash in production)
    // For demo, plain comparison; replace with: password_verify($password, $user['password_hash'])
    if ($password !== $user['password_hash']) {
        respondError('Invalid username or password.', 401);
    }

    // Update last login
    $conn2 = getDB();
    execute($conn2, "UPDATE Users SET last_login = GETDATE() WHERE user_id = ?", [$user['user_id']]);

    // Log audit
    execute($conn2, "INSERT INTO AuditLog (user_id, action, table_name, record_id)
                     VALUES (?, 'LOGIN', 'Users', ?)",
            [$user['user_id'], (string)$user['user_id']]);

    // Store session
    $sessionUser = [
        'user_id'   => $user['user_id'],
        'username'  => $user['username'],
        'full_name' => $user['full_name'],
        'role_name' => $user['role_name'],
    ];
    $_SESSION['user'] = $sessionUser;

    respond(['success' => true, 'user' => $sessionUser]);
}

// ── POST /api/auth.php?action=logout ───────────────────────
if ($method === 'POST' && $action === 'logout') {
    $user = $_SESSION['user'] ?? null;
    if ($user) {
        $conn = getDB();
        execute($conn, "INSERT INTO AuditLog (user_id, action, table_name, record_id)
                        VALUES (?, 'LOGOUT', 'Users', ?)",
                [$user['user_id'], (string)$user['user_id']]);
    }
    session_destroy();
    respond(['success' => true, 'message' => 'Logged out.']);
}

// ── GET /api/auth.php?action=me ────────────────────────────
if ($method === 'GET' && $action === 'me') {
    if (empty($_SESSION['user'])) {
        respond(['authenticated' => false]);
    }
    respond(['authenticated' => true, 'user' => $_SESSION['user']]);
}

respondError('Invalid action.', 404);
