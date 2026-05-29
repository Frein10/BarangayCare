<?php
// ============================================================
//  api/billing.php  |  POS / Transactions
// ============================================================
require_once 'config.php';
$method = $_SERVER['REQUEST_METHOD'];
$user   = requireAuth();
$conn   = getDB();
$id     = $_GET['id'] ?? null;

if ($method === 'GET' && !$id) {
    $limit = intval($_GET['limit'] ?? 50);
    respond(['success' => true,
             'data' => fetchAll($conn,
                "SELECT TOP $limit * FROM vw_TransactionHistory ORDER BY created_at DESC")]);
}

if ($method === 'GET' && $id) {
    $txn   = fetchOne($conn, "SELECT * FROM vw_TransactionHistory WHERE transaction_id = ?", [$id]);
    $items = fetchAll($conn, "SELECT * FROM TransactionItems WHERE transaction_id = ?", [$id]);
    if (!$txn) respondError('Transaction not found.', 404);
    respond(['success' => true, 'data' => $txn, 'items' => $items]);
}

if ($method === 'POST') {
    requireRole($user, ['admin', 'receptionist', 'pharmacist']);
    $b = getBody();

    if (empty($b['items']) || !is_array($b['items']))
        respondError('Items array is required.');
    if (!isset($b['cash_received']))
        respondError('cash_received is required.');

    // Generate transaction ID
    $date  = date('Ymd');
    $last  = fetchOne($conn,
        "SELECT TOP 1 transaction_id FROM Transactions WHERE transaction_id LIKE ? ORDER BY transaction_id DESC",
        ["TXN-$date-%"]
    );
    $seq   = $last ? intval(substr($last['transaction_id'], -3)) + 1 : 1;
    $txnId = "TXN-$date-" . str_pad($seq, 3, '0', STR_PAD_LEFT);

    $result = fetchOne($conn,
        "EXEC sp_ProcessPayment
            @transaction_id  = ?,
            @patient_id      = ?,
            @walk_in_name    = ?,
            @consultation_id = ?,
            @cashier_id      = ?,
            @discount_pct    = ?,
            @cash_received   = ?,
            @items           = ?",
        [
            $txnId,
            $b['patient_id']      ?? null,
            $b['walk_in_name']    ?? null,
            $b['consultation_id'] ?? null,
            $user['user_id'],
            $b['discount_pct']    ?? 0,
            $b['cash_received'],
            json_encode($b['items']),
        ]
    );

    if ($result['result'] !== 'SUCCESS')
        respondError($result['message'] ?? 'Payment failed.');

    respond(['success' => true, 'data' => $result, 'message' => 'Payment processed.'], 201);
}

// Void a transaction (soft delete)
if ($method === 'DELETE' && $id) {
    requireRole($user, ['admin']);
    execute($conn,
        "UPDATE Transactions SET status = 'void', is_deleted = 1, deleted_at = GETDATE()
         WHERE transaction_id = ? AND status = 'paid'",
        [$id]
    );
    execute($conn, "INSERT INTO AuditLog (user_id, action, table_name, record_id)
                    VALUES (?, 'VOID', 'Transactions', ?)", [$user['user_id'], $id]);
    respond(['success' => true, 'message' => 'Transaction voided.']);
}
