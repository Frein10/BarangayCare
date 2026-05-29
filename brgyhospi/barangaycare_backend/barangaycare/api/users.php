<?php
// ============================================================
//  api/users.php  |  User Management (Admin only)
// ============================================================
require_once 'config.php';
$method = $_SERVER['REQUEST_METHOD'];
$user   = requireAuth();
requireRole($user, ['admin']);
$conn   = getDB();
$id     = $_GET['id'] ?? null;

if ($method === 'GET')
    respond(['success' => true,
             'data' => fetchAll($conn, "SELECT * FROM vw_UserRoles ORDER BY role_name, full_name")]);

if ($method === 'POST') {
    $b = getBody();
    if (empty($b['username']) || empty($b['password']) || empty($b['role_name']))
        respondError('username, password, and role_name required.');

    $exists = fetchOne($conn, "SELECT user_id FROM Users WHERE username = ?", [$b['username']]);
    if ($exists) respondError('Username already exists.');

    $role = fetchOne($conn, "SELECT role_id FROM Roles WHERE role_name = ?", [$b['role_name']]);
    if (!$role) respondError('Invalid role.');

    // In production: password_hash($b['password'], PASSWORD_DEFAULT)
    execute($conn,
        "INSERT INTO Users (username, full_name, password_hash, role_id, status)
         VALUES (?, ?, ?, ?, 'active')",
        [$b['username'], $b['full_name'] ?? $b['username'],
         $b['password'], $role['role_id']]
    );
    respond(['success' => true, 'message' => 'User created.'], 201);
}

if ($method === 'PUT' && $id) {
    $b      = getBody();
    $status = $b['status'] ?? null;
    if ($status && !in_array($status, ['active','inactive','suspended']))
        respondError('Invalid status.');

    $role = fetchOne($conn, "SELECT role_id FROM Roles WHERE role_name = ?", [$b['role_name'] ?? '']);
    if (!$role) respondError('Invalid role.');

    $pwSql   = $b['password'] ? ", password_hash = ?" : "";
    $params  = $b['password']
        ? [$b['full_name'] ?? '', $role['role_id'], $status ?? 'active', $b['password'], $id]
        : [$b['full_name'] ?? '', $role['role_id'], $status ?? 'active', $id];

    execute($conn,
        "UPDATE Users SET full_name=?, role_id=?, status=? $pwSql WHERE user_id=? AND is_deleted=0",
        $params
    );
    respond(['success' => true, 'message' => 'User updated.']);
}

if ($method === 'DELETE' && $id) {
    if ($id == $user['user_id']) respondError('Cannot delete your own account.');
    execute($conn,
        "UPDATE Users SET is_deleted=1, deleted_at=GETDATE() WHERE user_id=?", [$id]);
    respond(['success' => true, 'message' => 'User deactivated (restorable).']);
}
