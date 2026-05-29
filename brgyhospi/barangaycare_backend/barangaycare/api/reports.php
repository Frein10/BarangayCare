<?php
// ============================================================
//  api/reports.php  |  Dashboard + All Reports
// ============================================================
require_once 'config.php';
$method = $_SERVER['REQUEST_METHOD'];
$user   = requireAuth();
$conn   = getDB();
$type   = $_GET['type'] ?? 'dashboard';

// ── Dashboard KPIs ─────────────────────────────────────────
if ($type === 'dashboard') {
    $stats   = fetchOne($conn, "SELECT * FROM vw_DashboardStats");
    $recent  = fetchAll($conn, "SELECT TOP 5 * FROM vw_ActivePatients ORDER BY last_visit DESC");
    $lowstock = fetchAll($conn, "SELECT * FROM vw_InventoryStatus WHERE status IN ('lowstock','critical') ORDER BY stock_qty ASC");
    respond(['success' => true, 'stats' => $stats, 'recent_patients' => $recent, 'low_stock' => $lowstock]);
}

// ── Daily Sales Report ─────────────────────────────────────
if ($type === 'daily_sales') {
    $days = intval($_GET['days'] ?? 30);
    $data = fetchAll($conn,
        "SELECT TOP $days * FROM vw_DailySalesReport ORDER BY sale_date DESC");
    respond(['success' => true, 'data' => $data]);
}

// ── Top Medicines ──────────────────────────────────────────
if ($type === 'top_medicines') {
    respond(['success' => true,
             'data' => fetchAll($conn, "SELECT * FROM vw_TopMedicines")]);
}

// ── Patient Visits per Month ───────────────────────────────
if ($type === 'visits') {
    $data = fetchAll($conn,
        "SELECT YEAR(started_at) AS yr, MONTH(started_at) AS mo,
                DATENAME(MONTH, started_at) AS month_name,
                COUNT(*) AS visit_count
         FROM Consultations
         WHERE is_deleted = 0
         GROUP BY YEAR(started_at), MONTH(started_at), DATENAME(MONTH, started_at)
         ORDER BY yr DESC, mo DESC");
    respond(['success' => true, 'data' => $data]);
}

// ── Inventory Status Summary ───────────────────────────────
if ($type === 'inventory') {
    $data = fetchAll($conn,
        "SELECT status, COUNT(*) AS count, SUM(stock_qty * unit_price) AS total_value
         FROM vw_InventoryStatus
         GROUP BY status");
    $expiring = fetchAll($conn,
        "SELECT * FROM vw_InventoryStatus WHERE expiring_soon = 1 ORDER BY expiry_date ASC");
    respond(['success' => true, 'summary' => $data, 'expiring' => $expiring]);
}

// ── OLAP Revenue Rollup ────────────────────────────────────
if ($type === 'olap_revenue') {
    requireRole($user, ['admin']);
    respond(['success' => true,
             'data' => fetchAll($conn, "SELECT * FROM vw_OLAP_RevenueRollup ORDER BY year, quarter")]);
}

// ── OLAP Top Medicine Ranks ────────────────────────────────
if ($type === 'olap_medicines') {
    requireRole($user, ['admin']);
    respond(['success' => true,
             'data' => fetchAll($conn, "SELECT * FROM vw_OLAP_TopMedicinesRank ORDER BY revenue_rank")]);
}

// ── Audit Log ──────────────────────────────────────────────
if ($type === 'audit') {
    requireRole($user, ['admin']);
    $limit = intval($_GET['limit'] ?? 100);
    respond(['success' => true,
             'data' => fetchAll($conn,
                "SELECT TOP $limit a.*, u.username FROM AuditLog a
                 LEFT JOIN Users u ON a.user_id = u.user_id
                 ORDER BY a.logged_at DESC")]);
}

respondError('Unknown report type.', 404);
