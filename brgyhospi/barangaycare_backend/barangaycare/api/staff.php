<?php
// ============================================================
//  api/staff.php
// ============================================================
require_once 'config.php';
$method = $_SERVER['REQUEST_METHOD'];
$user   = requireAuth();
$conn   = getDB();
$id     = $_GET['id'] ?? null;

if ($method === 'GET')
    respond(['success' => true,
             'data' => fetchAll($conn, "SELECT * FROM vw_ActiveStaff ORDER BY role, full_name")]);

if ($method === 'POST') {
    requireRole($user, ['admin']);
    $b = getBody();
    $last = fetchOne($conn, "SELECT TOP 1 staff_id FROM Staff ORDER BY staff_id DESC");
    $num  = $last ? intval(substr($last['staff_id'], 4)) + 1 : 1;
    $sid  = 'STF-' . str_pad($num, 3, '0', STR_PAD_LEFT);
    execute($conn,
        "INSERT INTO Staff (staff_id, full_name, role, specialization, contact, schedule, status)
         VALUES (?, ?, ?, ?, ?, ?, ?)",
        [$sid, $b['full_name'], $b['role'], $b['specialization'] ?? null,
         $b['contact'] ?? null, $b['schedule'] ?? null, $b['status'] ?? 'active']
    );
    respond(['success' => true, 'staff_id' => $sid, 'message' => 'Staff added.'], 201);
}

if ($method === 'PUT' && $id) {
    requireRole($user, ['admin']);
    $b = getBody();
    execute($conn,
        "UPDATE Staff SET full_name=?, role=?, specialization=?, contact=?, schedule=?, status=?
         WHERE staff_id=? AND is_deleted=0",
        [$b['full_name'], $b['role'], $b['specialization'] ?? null,
         $b['contact'] ?? null, $b['schedule'] ?? null, $b['status'] ?? 'active', $id]
    );
    respond(['success' => true, 'message' => 'Staff updated.']);
}

if ($method === 'DELETE' && $id) {
    requireRole($user, ['admin']);
    execute($conn,
        "UPDATE Staff SET is_deleted=1, deleted_at=GETDATE(), deleted_by=? WHERE staff_id=?",
        [$user['user_id'], $id]
    );
    respond(['success' => true, 'message' => 'Staff removed (restorable).']);
}
