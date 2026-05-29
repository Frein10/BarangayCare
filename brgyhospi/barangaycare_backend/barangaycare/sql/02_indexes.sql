-- ============================================================
--  BarangayCareDB  |  02_indexes.sql
--  Clustered + Non-Clustered Indexes
-- ============================================================

USE BarangayCareDB;
GO

-- ============================================================
--  NOTE: Clustered indexes are already created via PRIMARY KEY
--  constraints in the schema. Additional clustered indexes
--  cannot be added (one per table). The ones below are all
--  non-clustered unless explicitly noted.
-- ============================================================

-- ── USERS ──────────────────────────────────────────────────
CREATE NONCLUSTERED INDEX IX_Users_Username
    ON Users (username)
    INCLUDE (full_name, role_id, status, is_deleted);
GO

CREATE NONCLUSTERED INDEX IX_Users_RoleId
    ON Users (role_id)
    WHERE is_deleted = 0;
GO

-- ── PATIENTS ───────────────────────────────────────────────
CREATE NONCLUSTERED INDEX IX_Patients_FullName
    ON Patients (full_name)
    INCLUDE (patient_id, dob, gender, category, last_visit)
    WHERE is_deleted = 0;
GO

CREATE NONCLUSTERED INDEX IX_Patients_Category
    ON Patients (category)
    WHERE is_deleted = 0;
GO

CREATE NONCLUSTERED INDEX IX_Patients_LastVisit
    ON Patients (last_visit DESC)
    WHERE is_deleted = 0;
GO

-- ── QUEUE ──────────────────────────────────────────────────
CREATE NONCLUSTERED INDEX IX_Queue_Date_Status
    ON Queue (queue_date, status)
    INCLUDE (ticket_num, patient_id, is_priority, issued_at);
GO

CREATE NONCLUSTERED INDEX IX_Queue_PatientId
    ON Queue (patient_id)
    WHERE patient_id IS NOT NULL;
GO

CREATE NONCLUSTERED INDEX IX_Queue_Priority
    ON Queue (is_priority DESC, issued_at ASC)
    WHERE status = 'waiting';
GO

-- ── CONSULTATIONS ──────────────────────────────────────────
CREATE NONCLUSTERED INDEX IX_Consult_PatientId
    ON Consultations (patient_id)
    WHERE is_deleted = 0;
GO

CREATE NONCLUSTERED INDEX IX_Consult_DoctorId
    ON Consultations (doctor_id, started_at DESC)
    WHERE is_deleted = 0;
GO

CREATE NONCLUSTERED INDEX IX_Consult_QueueId
    ON Consultations (queue_id);
GO

-- ── INVENTORY ──────────────────────────────────────────────
CREATE NONCLUSTERED INDEX IX_Inventory_Name
    ON Inventory (item_name)
    INCLUDE (item_code, stock_qty, unit_price, status)
    WHERE is_deleted = 0;
GO

CREATE NONCLUSTERED INDEX IX_Inventory_Status
    ON Inventory (status)
    INCLUDE (item_code, item_name, stock_qty, threshold)
    WHERE is_deleted = 0;
GO

CREATE NONCLUSTERED INDEX IX_Inventory_Expiry
    ON Inventory (expiry_date)
    WHERE is_deleted = 0 AND expiry_date IS NOT NULL;
GO

CREATE NONCLUSTERED INDEX IX_Inventory_CategoryId
    ON Inventory (category_id)
    WHERE is_deleted = 0;
GO

-- ── TRANSACTIONS ───────────────────────────────────────────
CREATE NONCLUSTERED INDEX IX_Txn_PatientId
    ON Transactions (patient_id)
    WHERE patient_id IS NOT NULL AND is_deleted = 0;
GO

CREATE NONCLUSTERED INDEX IX_Txn_CashierId
    ON Transactions (cashier_id, created_at DESC)
    WHERE is_deleted = 0;
GO

CREATE NONCLUSTERED INDEX IX_Txn_CreatedAt
    ON Transactions (created_at DESC)
    INCLUDE (transaction_id, patient_id, total_amt, status)
    WHERE is_deleted = 0;
GO

-- ── TRANSACTION ITEMS ──────────────────────────────────────
CREATE NONCLUSTERED INDEX IX_TxnItem_TxnId
    ON TransactionItems (transaction_id)
    INCLUDE (item_code, description, quantity, line_total);
GO

CREATE NONCLUSTERED INDEX IX_TxnItem_ItemCode
    ON TransactionItems (item_code)
    WHERE item_code IS NOT NULL;
GO

-- ── STAFF ──────────────────────────────────────────────────
CREATE NONCLUSTERED INDEX IX_Staff_Role
    ON Staff (role)
    WHERE is_deleted = 0;
GO

CREATE NONCLUSTERED INDEX IX_Staff_Status
    ON Staff (status)
    WHERE is_deleted = 0;
GO

-- ── AUDIT LOG ──────────────────────────────────────────────
CREATE NONCLUSTERED INDEX IX_Audit_UserId
    ON AuditLog (user_id, logged_at DESC);
GO

CREATE NONCLUSTERED INDEX IX_Audit_TableName
    ON AuditLog (table_name, logged_at DESC);
GO

-- ── INVENTORY LOG ──────────────────────────────────────────
CREATE NONCLUSTERED INDEX IX_InvLog_ItemCode
    ON InventoryLog (item_code, changed_at DESC);
GO

CREATE NONCLUSTERED INDEX IX_InvLog_ChangeType
    ON InventoryLog (change_type, changed_at DESC);
GO

PRINT 'Indexes created successfully.';
GO
