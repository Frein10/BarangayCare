<?php
// ============================================================
//  api/consultation.php
// ============================================================
require_once 'config.php';
$method = $_SERVER['REQUEST_METHOD'];
$user   = requireAuth();
$conn   = getDB();
$id     = $_GET['id'] ?? null;

if ($method === 'GET' && $id) {
    respond(['success' => true,
             'data' => fetchOne($conn, "SELECT * FROM vw_ConsultationSummary WHERE consultation_id = ?", [$id])]);
}

if ($method === 'GET' && !$id) {
    $qid = $_GET['queue_id'] ?? null;
    if ($qid) {
        respond(['success' => true,
                 'data' => fetchOne($conn, "SELECT * FROM vw_ConsultationSummary WHERE queue_id = ?", [$qid])]);
    }
    respond(['success' => true,
             'data' => fetchAll($conn, "SELECT * FROM vw_ConsultationSummary ORDER BY started_at DESC")]);
}

if ($method === 'POST') {
    requireRole($user, ['admin', 'doctor']);
    $b = getBody();
    if (empty($b['queue_id']) || empty($b['patient_id'])) respondError('queue_id and patient_id required.');

    execute($conn,
        "INSERT INTO Consultations (queue_id, patient_id, doctor_id, chief_complaint, diagnosis, doctor_notes)
         VALUES (?, ?, ?, ?, ?, ?)",
        [$b['queue_id'], $b['patient_id'], $user['user_id'],
         $b['chief_complaint'] ?? null, $b['diagnosis'] ?? null, $b['doctor_notes'] ?? null]
    );
    $new_id = fetchOne($conn, "SELECT SCOPE_IDENTITY() AS id");
    respond(['success' => true, 'consultation_id' => $new_id['id'] ?? null, 'message' => 'Consultation started.'], 201);
}

if ($method === 'PUT' && $id) {
    requireRole($user, ['admin', 'doctor']);
    $b = getBody();

    $setComplete = isset($b['status']) && $b['status'] === 'completed'
        ? ", status = 'completed', completed_at = GETDATE()" : "";

    execute($conn,
        "UPDATE Consultations SET
            chief_complaint = ?, diagnosis = ?, doctor_notes = ? $setComplete
         WHERE consultation_id = ? AND is_deleted = 0",
        [$b['chief_complaint'] ?? null, $b['diagnosis'] ?? null,
         $b['doctor_notes'] ?? null, $id]
    );

    // Insert prescription items if provided
    if (!empty($b['prescriptions'])) {
        // Remove old ones first
        execute($conn, "DELETE FROM PrescriptionItems WHERE consultation_id = ?", [$id]);
        foreach ($b['prescriptions'] as $rx) {
            execute($conn,
                "INSERT INTO PrescriptionItems (consultation_id, medicine_name, dosage, duration)
                 VALUES (?, ?, ?, ?)",
                [$id, $rx['medicine_name'], $rx['dosage'] ?? null, $rx['duration'] ?? null]
            );
        }
    }

    respond(['success' => true, 'message' => 'Consultation updated.']);
}
