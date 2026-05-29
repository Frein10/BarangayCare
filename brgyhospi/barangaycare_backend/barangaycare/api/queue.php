<?php
// ============================================================
//  api/queue.php  |  Queue Management
// ============================================================
require_once 'config.php';
$method = $_SERVER['REQUEST_METHOD'];
$user   = requireAuth();
$conn   = getDB();
$id     = $_GET['id'] ?? null;

if ($method === 'GET') {
    respond(['success' => true, 'data' => fetchAll($conn,
        "SELECT * FROM vw_TodayQueue ORDER BY is_priority DESC, issued_at ASC")]);
}

if ($method === 'POST') {
    requireRole($user, ['admin', 'receptionist']);
    $b = getBody();
    $result = fetchOne($conn,
        "EXEC sp_IssueQueueTicket @patient_id=?, @walk_in_name=?, @ticket_type=?, @issued_by=?",
        [$b['patient_id'] ?? null, $b['walk_in_name'] ?? null,
         $b['ticket_type'] ?? 'regular', $user['user_id']]
    );
    if ($result['result'] !== 'SUCCESS') respondError($result['message'] ?? 'Failed.');
    respond(['success' => true, 'data' => $result, 'message' => 'Ticket issued.'], 201);
}

if ($method === 'PUT' && $id) {
    requireRole($user, ['admin', 'receptionist', 'doctor']);
    $b      = getBody();
    $status = $b['status'] ?? null;
    if (!in_array($status, ['waiting','serving','done','cancelled']))
        respondError('Invalid status.');
    $extra = $status === 'serving' ? ", served_at = GETDATE()" :
            ($status === 'done'    ? ", done_at   = GETDATE()" : "");
    execute($conn, "UPDATE Queue SET status = ? $extra WHERE queue_id = ?", [$status, $id]);
    respond(['success' => true, 'message' => 'Queue status updated.']);
}
