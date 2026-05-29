<?php
// ============================================================
//  BarangayCareDB  |  api/config.php
//  SQL Server Connection (using sqlsrv driver)
// ============================================================

define('DB_SERVER',   'localhost');
define('DB_NAME',     'BarangayCareDB');
define('DB_USER',     'sa');           // change to your SQL Server login
define('DB_PASSWORD', 'YourPassword123!'); // change this

// ── Headers for all API responses ──────────────────────────
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

// ── Connect ────────────────────────────────────────────────
function getDB(): mixed {
    $connectionInfo = [
        'Database'               => DB_NAME,
        'UID'                    => DB_USER,
        'PWD'                    => DB_PASSWORD,
        'CharacterSet'           => 'UTF-8',
        'TrustServerCertificate' => true,
    ];
    $conn = sqlsrv_connect(DB_SERVER, $connectionInfo);
    if (!$conn) {
        http_response_code(500);
        echo json_encode(['error' => 'Database connection failed', 'details' => sqlsrv_errors()]);
        exit();
    }
    return $conn;
}

// ── Helpers ────────────────────────────────────────────────
function respond(mixed $data, int $code = 200): void {
    http_response_code($code);
    echo json_encode($data);
    exit();
}

function respondError(string $message, int $code = 400): void {
    respond(['success' => false, 'error' => $message], $code);
}

function fetchAll(mixed $conn, string $sql, array $params = []): array {
    $stmt   = sqlsrv_query($conn, $sql, $params);
    if ($stmt === false) {
        respondError('Query failed: ' . print_r(sqlsrv_errors(), true), 500);
    }
    $rows = [];
    while ($row = sqlsrv_fetch_array($stmt, SQLSRV_FETCH_ASSOC)) {
        // Convert DateTime objects to strings
        foreach ($row as $k => $v) {
            if ($v instanceof DateTime) $row[$k] = $v->format('Y-m-d H:i:s');
        }
        $rows[] = $row;
    }
    return $rows;
}

function fetchOne(mixed $conn, string $sql, array $params = []): ?array {
    $rows = fetchAll($conn, $sql, $params);
    return $rows[0] ?? null;
}

function execute(mixed $conn, string $sql, array $params = []): bool {
    $stmt = sqlsrv_query($conn, $sql, $params);
    if ($stmt === false) {
        respondError('Execute failed: ' . print_r(sqlsrv_errors(), true), 500);
    }
    return true;
}

function getBody(): array {
    $raw = file_get_contents('php://input');
    return json_decode($raw, true) ?? [];
}

function requireAuth(): array {
    session_start();
    if (empty($_SESSION['user'])) {
        respondError('Unauthorized', 401);
    }
    return $_SESSION['user'];
}

function requireRole(array $user, array $allowedRoles): void {
    if (!in_array($user['role_name'], $allowedRoles)) {
        respondError('Access denied for role: ' . $user['role_name'], 403);
    }
}
