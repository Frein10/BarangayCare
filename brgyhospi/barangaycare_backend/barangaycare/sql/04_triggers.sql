-- ============================================================
--  BarangayCareDB  |  04_triggers.sql
--  Database Triggers
-- ============================================================

USE BarangayCareDB;
GO

-- ============================================================
--  TRIGGER 1: trg_Inventory_UpdateStatus
--  Auto-updates inventory status after stock changes
-- ============================================================
CREATE OR ALTER TRIGGER trg_Inventory_UpdateStatus
ON Inventory
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE i
    SET
        i.status = CASE
            WHEN i.stock_qty <= 0               THEN 'critical'
            WHEN i.stock_qty < i.threshold      THEN
                CASE WHEN i.stock_qty < 5       THEN 'critical'
                     ELSE 'lowstock' END
            ELSE 'instock'
        END,
        i.updated_at = GETDATE()
    FROM Inventory i
    INNER JOIN inserted ins ON i.item_code = ins.item_code;
END;
GO

-- ============================================================
--  TRIGGER 2: trg_TransactionItems_DeductStock
--  Auto-deducts inventory when a transaction item is inserted
-- ============================================================
CREATE OR ALTER TRIGGER trg_TransactionItems_DeductStock
ON TransactionItems
AFTER INSERT
AS
BEGIN
    SET NOCOUNT ON;

    -- Only process medicine items (not services)
    IF EXISTS (SELECT 1 FROM inserted WHERE is_service = 0 AND item_code IS NOT NULL)
    BEGIN
        -- Log the stock movement before deducting
        INSERT INTO InventoryLog (item_code, change_type, qty_before, qty_change, qty_after, reference_id, notes, changed_by)
        SELECT
            i.item_code,
            'sale',
            i.stock_qty,
            -ins.quantity,
            i.stock_qty - ins.quantity,
            ins.transaction_id,
            'Auto-deducted from transaction',
            NULL
        FROM inserted ins
        JOIN Inventory i ON ins.item_code = i.item_code
        WHERE ins.is_service = 0 AND ins.item_code IS NOT NULL;

        -- Deduct stock
        UPDATE i
        SET i.stock_qty = i.stock_qty - ins.quantity
        FROM Inventory i
        INNER JOIN inserted ins ON i.item_code = ins.item_code
        WHERE ins.is_service = 0 AND ins.item_code IS NOT NULL;
    END
END;
GO

-- ============================================================
--  TRIGGER 3: trg_Queue_SetPriority
--  Auto-sets is_priority based on patient category
-- ============================================================
CREATE OR ALTER TRIGGER trg_Queue_SetPriority
ON Queue
AFTER INSERT
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE q
    SET q.is_priority = 1,
        q.ticket_type = 'priority'
    FROM Queue q
    INNER JOIN inserted ins ON q.queue_id = ins.queue_id
    INNER JOIN Patients p   ON ins.patient_id = p.patient_id
    WHERE p.category IN ('senior', 'pwd')
      AND ins.patient_id IS NOT NULL;
END;
GO

-- ============================================================
--  TRIGGER 4: trg_Consultation_UpdateQueueStatus
--  When consultation is completed, marks queue entry as done
-- ============================================================
CREATE OR ALTER TRIGGER trg_Consultation_UpdateQueueStatus
ON Consultations
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    -- When consultation status changes to 'completed'
    UPDATE q
    SET q.status  = 'done',
        q.done_at = GETDATE()
    FROM Queue q
    INNER JOIN inserted ins ON q.queue_id = ins.queue_id
    INNER JOIN deleted  del ON del.queue_id = ins.queue_id
    WHERE ins.status = 'completed'
      AND del.status <> 'completed';
END;
GO

-- ============================================================
--  TRIGGER 5: trg_Patients_AuditDelete
--  Logs every soft-delete action on Patients
-- ============================================================
CREATE OR ALTER TRIGGER trg_Patients_AuditDelete
ON Patients
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    INSERT INTO AuditLog (user_id, action, table_name, record_id, old_values, new_values)
    SELECT
        ins.deleted_by,
        CASE WHEN ins.is_deleted = 1 AND del.is_deleted = 0 THEN 'SOFT_DELETE'
             WHEN ins.is_deleted = 0 AND del.is_deleted = 1 THEN 'RESTORE'
             ELSE 'UPDATE'
        END,
        'Patients',
        ins.patient_id,
        CONCAT('is_deleted:', del.is_deleted, ', full_name:', del.full_name),
        CONCAT('is_deleted:', ins.is_deleted, ', full_name:', ins.full_name)
    FROM inserted ins
    JOIN deleted del ON ins.patient_id = del.patient_id
    WHERE ins.is_deleted <> del.is_deleted;
END;
GO

-- ============================================================
--  TRIGGER 6: trg_Users_AuditLogin
--  Logs user last_login timestamp on update
-- ============================================================
CREATE OR ALTER TRIGGER trg_Users_AuditActivity
ON Users
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    INSERT INTO AuditLog (user_id, action, table_name, record_id, old_values, new_values)
    SELECT
        ins.user_id,
        'UPDATE',
        'Users',
        CAST(ins.user_id AS VARCHAR),
        CONCAT('status:', del.status, ', last_login:', ISNULL(CAST(del.last_login AS VARCHAR), 'NULL')),
        CONCAT('status:', ins.status, ', last_login:', ISNULL(CAST(ins.last_login AS VARCHAR), 'NULL'))
    FROM inserted ins
    JOIN deleted del ON ins.user_id = del.user_id
    WHERE ins.status <> del.status OR ins.last_login <> del.last_login;
END;
GO

-- ============================================================
--  TRIGGER 7: trg_Inventory_AuditChanges
--  Logs manual inventory edits
-- ============================================================
CREATE OR ALTER TRIGGER trg_Inventory_AuditChanges
ON Inventory
AFTER INSERT, UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    -- Only log manual stock changes (not trigger-driven ones)
    -- Detect update vs insert
    IF EXISTS (SELECT 1 FROM deleted)
    BEGIN
        INSERT INTO AuditLog (action, table_name, record_id, old_values, new_values)
        SELECT
            'UPDATE',
            'Inventory',
            ins.item_code,
            CONCAT('stock:', del.stock_qty, ', price:', del.unit_price, ', status:', del.status),
            CONCAT('stock:', ins.stock_qty, ', price:', ins.unit_price, ', status:', ins.status)
        FROM inserted ins
        JOIN deleted del ON ins.item_code = del.item_code
        WHERE ins.stock_qty <> del.stock_qty
           OR ins.unit_price <> del.unit_price;
    END
    ELSE
    BEGIN
        INSERT INTO AuditLog (action, table_name, record_id, new_values)
        SELECT
            'INSERT',
            'Inventory',
            item_code,
            CONCAT('name:', item_name, ', stock:', stock_qty, ', price:', unit_price)
        FROM inserted;
    END
END;
GO

-- ============================================================
--  TRIGGER 8: trg_Patient_UpdateLastVisit
--  Updates patient last_visit when consultation is completed
-- ============================================================
CREATE OR ALTER TRIGGER trg_Patient_UpdateLastVisit
ON Consultations
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE p
    SET p.last_visit = CAST(GETDATE() AS DATE)
    FROM Patients p
    INNER JOIN inserted ins ON p.patient_id = ins.patient_id
    INNER JOIN deleted  del ON del.consultation_id = ins.consultation_id
    WHERE ins.status = 'completed'
      AND del.status <> 'completed';
END;
GO

PRINT 'Triggers created successfully.';
GO
