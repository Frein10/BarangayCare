<?php
// ============================================================
//  api/inventory.php
// ============================================================
require_once 'config.php';
$method = $_SERVER['REQUEST_METHOD'];
$user   = requireAuth();
$conn   = getDB();
$id     = $_GET['id'] ?? null;

if ($method === 'GET') {
    $status = $_GET['status'] ?? null;
    $sql    = "SELECT * FROM vw_InventoryStatus";
    $params = [];
    if ($status) { $sql .= " WHERE status = ?"; $params[] = $status; }
    $sql .= " ORDER BY item_name";
    respond(['success' => true, 'data' => fetchAll($conn, $sql, $params)]);
}

if ($method === 'POST') {
    requireRole($user, ['admin', 'pharmacist']);
    $b = getBody();
    if (empty($b['item_code']) || empty($b['item_name'])) respondError('item_code and item_name required.');
    execute($conn,
        "INSERT INTO Inventory (item_code, item_name, category_id, supplier_id, stock_qty, threshold, unit_price, expiry_date)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        [$b['item_code'], $b['item_name'], $b['category_id'], $b['supplier_id'],
         $b['stock_qty'] ?? 0, $b['threshold'] ?? 20, $b['unit_price'] ?? 0,
         $b['expiry_date'] ?? null]
    );
    respond(['success' => true, 'message' => 'Medicine added.'], 201);
}

if ($method === 'PUT' && $id) {
    requireRole($user, ['admin', 'pharmacist']);
    $b = getBody();
    execute($conn,
        "UPDATE Inventory SET item_name=?, category_id=?, supplier_id=?, stock_qty=?,
                              threshold=?, unit_price=?, expiry_date=?
         WHERE item_code = ? AND is_deleted = 0",
        [$b['item_name'], $b['category_id'], $b['supplier_id'], $b['stock_qty'],
         $b['threshold'], $b['unit_price'], $b['expiry_date'] ?? null, $id]
    );
    respond(['success' => true, 'message' => 'Medicine updated.']);
}

if ($method === 'DELETE' && $id) {
    requireRole($user, ['admin']);
    execute($conn,
        "UPDATE Inventory SET is_deleted=1, deleted_at=GETDATE() WHERE item_code=?", [$id]);
    respond(['success' => true, 'message' => 'Medicine removed (restorable).']);
}
