-- ============================================================
--  BarangayCareDB  |  03_views.sql
--  Views for Abstraction, Security, and Reporting
-- ============================================================

USE BarangayCareDB;
GO

-- ============================================================
--  VIEW 1: vw_ActivePatients
--  Security: hides soft-deleted patients
-- ============================================================
CREATE OR ALTER VIEW vw_ActivePatients AS
SELECT
    p.patient_id,
    p.full_name,
    p.dob,
    DATEDIFF(YEAR, p.dob, GETDATE()) -
        CASE WHEN MONTH(p.dob) > MONTH(GETDATE()) OR
                  (MONTH(p.dob) = MONTH(GETDATE()) AND DAY(p.dob) > DAY(GETDATE()))
             THEN 1 ELSE 0 END                      AS age,
    p.gender,
    p.contact,
    p.address,
    p.category,
    p.med_history,
    p.last_visit,
    p.created_at,
    u.username                                       AS registered_by
FROM Patients p
LEFT JOIN Users u ON p.created_by = u.user_id
WHERE p.is_deleted = 0;
GO

-- ============================================================
--  VIEW 2: vw_DeletedPatients
--  Allows admin to see and restore soft-deleted records
-- ============================================================
CREATE OR ALTER VIEW vw_DeletedPatients AS
SELECT
    p.patient_id,
    p.full_name,
    p.dob,
    p.gender,
    p.category,
    p.deleted_at,
    u.username AS deleted_by
FROM Patients p
LEFT JOIN Users u ON p.deleted_by = u.user_id
WHERE p.is_deleted = 1;
GO

-- ============================================================
--  VIEW 3: vw_TodayQueue
--  Current day's queue with patient info
-- ============================================================
CREATE OR ALTER VIEW vw_TodayQueue AS
SELECT
    q.queue_id,
    q.ticket_num,
    q.patient_id,
    COALESCE(p.full_name, q.walk_in_name, 'Walk-in') AS patient_name,
    p.category,
    q.ticket_type,
    q.is_priority,
    q.status,
    q.issued_at,
    q.served_at,
    q.done_at,
    DATEDIFF(MINUTE, q.issued_at, GETDATE())          AS wait_minutes
FROM Queue q
LEFT JOIN Patients p ON q.patient_id = p.patient_id
WHERE q.queue_date = CAST(GETDATE() AS DATE);
GO

-- ============================================================
--  VIEW 4: vw_ConsultationSummary
--  Consultation with patient and doctor details
-- ============================================================
CREATE OR ALTER VIEW vw_ConsultationSummary AS
SELECT
    c.consultation_id,
    c.queue_id,
    q.ticket_num,
    c.patient_id,
    p.full_name          AS patient_name,
    p.dob,
    DATEDIFF(YEAR, p.dob, GETDATE()) AS patient_age,
    p.gender,
    p.category,
    p.med_history,
    c.doctor_id,
    u.full_name          AS doctor_name,
    c.chief_complaint,
    c.diagnosis,
    c.doctor_notes,
    c.status,
    c.started_at,
    c.completed_at
FROM Consultations c
JOIN Patients p      ON c.patient_id = p.patient_id
JOIN Users u         ON c.doctor_id  = u.user_id
LEFT JOIN Queue q    ON c.queue_id   = q.queue_id
WHERE c.is_deleted = 0;
GO

-- ============================================================
--  VIEW 5: vw_InventoryStatus
--  Inventory with category/supplier names + expiry alert
-- ============================================================
CREATE OR ALTER VIEW vw_InventoryStatus AS
SELECT
    i.item_code,
    i.item_name,
    mc.category_name,
    s.supplier_name,
    i.stock_qty,
    i.threshold,
    i.unit_price,
    i.expiry_date,
    i.status,
    CASE
        WHEN i.expiry_date IS NOT NULL AND i.expiry_date <= DATEADD(DAY, 30, GETDATE())
             AND i.expiry_date >= GETDATE() THEN 1
        ELSE 0
    END                  AS expiring_soon,
    CASE
        WHEN i.expiry_date IS NOT NULL AND i.expiry_date < GETDATE() THEN 1
        ELSE 0
    END                  AS is_expired,
    i.updated_at
FROM Inventory i
JOIN MedicineCategories mc ON i.category_id = mc.category_id
JOIN Suppliers s            ON i.supplier_id = s.supplier_id
WHERE i.is_deleted = 0;
GO

-- ============================================================
--  VIEW 6: vw_TransactionHistory
--  Full transaction detail with patient and cashier
-- ============================================================
CREATE OR ALTER VIEW vw_TransactionHistory AS
SELECT
    t.transaction_id,
    t.created_at,
    COALESCE(p.full_name, t.walk_in_name, 'Walk-in') AS patient_name,
    t.patient_id,
    p.category                                         AS patient_category,
    u.full_name                                        AS cashier_name,
    t.subtotal,
    t.discount_pct,
    t.discount_amt,
    t.total_amt,
    t.cash_received,
    t.change_amt,
    t.status
FROM Transactions t
LEFT JOIN Patients p ON t.patient_id  = p.patient_id
JOIN Users u         ON t.cashier_id  = u.user_id
WHERE t.is_deleted = 0;
GO

-- ============================================================
--  VIEW 7: vw_DashboardStats
--  Single-query dashboard KPIs
-- ============================================================
CREATE OR ALTER VIEW vw_DashboardStats AS
SELECT
    (SELECT COUNT(*) FROM Patients WHERE is_deleted = 0)                          AS total_patients,
    (SELECT COUNT(*) FROM Queue WHERE queue_date = CAST(GETDATE() AS DATE)
                                  AND status = 'waiting')                          AS queue_waiting,
    (SELECT COUNT(*) FROM Queue WHERE queue_date = CAST(GETDATE() AS DATE)
                                  AND status = 'done')                             AS queue_done,
    (SELECT COUNT(*) FROM Inventory WHERE status IN ('lowstock','critical')
                                      AND is_deleted = 0)                          AS low_stock_count,
    (SELECT COUNT(*) FROM Inventory
     WHERE expiry_date IS NOT NULL
       AND expiry_date <= DATEADD(DAY, 30, GETDATE())
       AND expiry_date >= GETDATE()
       AND is_deleted = 0)                                                          AS expiring_soon,
    (SELECT ISNULL(SUM(total_amt), 0) FROM Transactions
     WHERE CAST(created_at AS DATE) = CAST(GETDATE() AS DATE)
       AND status = 'paid' AND is_deleted = 0)                                     AS today_revenue,
    (SELECT COUNT(*) FROM Transactions
     WHERE CAST(created_at AS DATE) = CAST(GETDATE() AS DATE)
       AND status = 'paid' AND is_deleted = 0)                                     AS today_transactions,
    (SELECT COUNT(*) FROM Staff WHERE status = 'active' AND is_deleted = 0)        AS staff_on_duty;
GO

-- ============================================================
--  VIEW 8: vw_TopMedicines
--  Most dispensed medicines (last 30 days)
-- ============================================================
CREATE OR ALTER VIEW vw_TopMedicines AS
SELECT TOP 10
    ti.item_code,
    i.item_name,
    SUM(ti.quantity)   AS total_dispensed,
    SUM(ti.line_total) AS total_revenue
FROM TransactionItems ti
JOIN Inventory i        ON ti.item_code = i.item_code
JOIN Transactions t     ON ti.transaction_id = t.transaction_id
WHERE ti.is_service = 0
  AND t.created_at >= DATEADD(DAY, -30, GETDATE())
  AND t.status = 'paid'
  AND t.is_deleted = 0
GROUP BY ti.item_code, i.item_name
ORDER BY total_dispensed DESC;
GO

-- ============================================================
--  VIEW 9: vw_UserRoles  (security abstraction - no passwords)
-- ============================================================
CREATE OR ALTER VIEW vw_UserRoles AS
SELECT
    u.user_id,
    u.username,
    u.full_name,
    r.role_name,
    r.description  AS role_description,
    u.status,
    u.last_login,
    u.created_at
FROM Users u
JOIN Roles r ON u.role_id = r.role_id
WHERE u.is_deleted = 0;
GO

-- ============================================================
--  VIEW 10: vw_ActiveStaff
-- ============================================================
CREATE OR ALTER VIEW vw_ActiveStaff AS
SELECT
    s.staff_id,
    s.full_name,
    s.role,
    s.specialization,
    s.contact,
    s.schedule,
    s.status,
    u.username AS linked_user
FROM Staff s
LEFT JOIN Users u ON s.user_id = u.user_id
WHERE s.is_deleted = 0;
GO

-- ============================================================
--  VIEW 11: vw_DailySalesReport
--  Daily revenue summary for reports module
-- ============================================================
CREATE OR ALTER VIEW vw_DailySalesReport AS
SELECT
    CAST(t.created_at AS DATE)  AS sale_date,
    COUNT(*)                    AS transaction_count,
    SUM(t.subtotal)             AS gross_revenue,
    SUM(t.discount_amt)         AS total_discounts,
    SUM(t.total_amt)            AS net_revenue,
    COUNT(DISTINCT t.patient_id) AS unique_patients
FROM Transactions t
WHERE t.status = 'paid'
  AND t.is_deleted = 0
GROUP BY CAST(t.created_at AS DATE);
GO

PRINT 'Views created successfully.';
GO
