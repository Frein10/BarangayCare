<?php
// ============================================================
//  api/patients.php  |  Full CRUD + Soft Delete + Restore
// ============================================================
require_once 'config.php';

$method = $_SERVER['REQUEST_METHOD'];
$user   = requireAuth();
$conn   = getDB();
$id     = $_GET['id']     ?? null;
$action = $_GET['action'] ?? null;

// ── GET /api/patients.php  (list all active) ───────────────
if ($method === 'GET' && !$id && !$action) {
    $search = $_GET['search'] ?? '';
    $sql    = "SELECT * FROM vw_ActivePatients";
    $params = [];
    if ($search) {
        $sql   .= " WHERE full_name LIKE ? OR patient_id LIKE ?";
        $params = ["%$search%", "%$search%"];
    }
    $sql .= " ORDER BY last_visit DESC, full_name";
    respond(['success' => true, 'data' => fetchAll($conn, $sql, $params)]);
}

// ── GET /api/patients.php?id=PT-0001 ──────────────────────
if ($method === 'GET' && $id) {
    $row = fetchOne($conn, "SELECT * FROM vw_ActivePatients WHERE patient_id = ?", [$id]);
    if (!$row) respondError('Patient not found.', 404);
    respond(['success' => true, 'data' => $row]);
}

// ── GET /api/patients.php?action=deleted  (admin only) ─────
if ($method === 'GET' && $action === 'deleted') {
    requireRole($user, ['admin']);
    respond(['success' => true, 'data' => fetchAll($conn, "SELECT * FROM vw_DeletedPatients ORDER BY deleted_at DESC")]);
}

// ── POST /api/patients.php  (create) ───────────────────────
if ($method === 'POST' && !$action) {
    requireRole($user, ['admin', 'receptionist']);
    $b = getBody();

    $required = ['full_name', 'dob', 'gender'];
    foreach ($required as $field) {
        if (empty($b[$field])) respondError("Field '$field' is required.");
    }

    // Generate patient ID
    $last = fetchOne($conn, "SELECT TOP 1 patient_id FROM Patients ORDER BY patient_id DESC");
    $num  = $last ? intval(substr($last['patient_id'], 3)) + 1 : 1;
    $pid  = 'PT-' . str_pad($num, 4, '0', STR_PAD_LEFT);

    execute($conn,
        "INSERT INTO Patients (patient_id, full_name, dob, gender, contact, address, category, med_history, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [
            $pid,
            $b['full_name'],
            $b['dob'],
            $b['gender'],
            $b['contact']     ?? null,
            $b['address']     ?? null,
            $b['category']    ?? 'regular',
            $b['med_history'] ?? null,
            $user['user_id'],
        ]
    );

    $new = fetchOne($conn, "SELECT * FROM vw_ActivePatients WHERE patient_id = ?", [$pid]);
    respond(['success' => true, 'data' => $new, 'message' => 'Patient registered.'], 201);
}

// ── PUT /api/patients.php?id=PT-0001  (update) ─────────────
if ($method === 'PUT' && $id) {
    requireRole($user, ['admin', 'receptionist']);
    $b = getBody();

    $exists = fetchOne($conn, "SELECT patient_id FROM Patients WHERE patient_id = ? AND is_deleted = 0", [$id]);
    if (!$exists) respondError('Patient not found.', 404);

    execute($conn,
        "UPDATE Patients SET
            full_name   = ?,
            dob         = ?,
            gender      = ?,
            contact     = ?,
            address     = ?,
            category    = ?,
            med_history = ?
         WHERE patient_id = ? AND is_deleted = 0",
        [
            $b['full_name'],
            $b['dob'],
            $b['gender'],
            $b['contact']     ?? null,
            $b['address']     ?? null,
            $b['category']    ?? 'regular',
            $b['med_history'] ?? null,
            $id,
        ]
    );

    execute($conn, "INSERT INTO AuditLog (user_id, action, table_name, record_id)
                    VALUES (?, 'UPDATE', 'Patients', ?)", [$user['user_id'], $id]);

    $updated = fetchOne($conn, "SELECT * FROM vw_ActivePatients WHERE patient_id = ?", [$id]);
    respond(['success' => true, 'data' => $updated, 'message' => 'Patient updated.']);
}

// ── DELETE /api/patients.php?id=PT-0001  (soft delete) ─────
if ($method === 'DELETE' && $id) {
    requireRole($user, ['admin', 'receptionist']);

    // Use stored procedure for safe soft-delete
    $result = fetchOne($conn,
        "EXEC sp_SoftDeletePatient @patient_id = ?, @deleted_by = ?",
        [$id, $user['user_id']]
    );

    if ($result['result'] !== 'SUCCESS') {
        respondError($result['message'] ?? 'Delete failed.');
    }
    respond(['success' => true, 'message' => 'Patient deleted (restorable).']);
}

// ── POST /api/patients.php?action=restore&id=PT-0001 ───────
if ($method === 'POST' && $action === 'restore' && $id) {
    requireRole($user, ['admin']);

    $result = fetchOne($conn,
        "EXEC sp_RestorePatient @patient_id = ?, @restored_by = ?",
        [$id, $user['user_id']]
    );

    if ($result['result'] !== 'SUCCESS') {
        respondError($result['message'] ?? 'Restore failed.');
    }
    respond(['success' => true, 'message' => 'Patient restored.']);
}

respondError('Invalid request.', 404);
