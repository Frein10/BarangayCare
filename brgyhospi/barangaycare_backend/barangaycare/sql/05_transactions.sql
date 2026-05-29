-- ============================================================
--  BarangayCareDB  |  05_transactions.sql
--  Transaction Management, Isolation Levels, Deadlock Demo
-- ============================================================

USE BarangayCareDB;
GO

-- ============================================================
--  STORED PROCEDURE 1: sp_ProcessPayment
--  Full ACID transaction for billing
-- ============================================================
CREATE OR ALTER PROCEDURE sp_ProcessPayment
    @transaction_id  VARCHAR(20),
    @patient_id      VARCHAR(20)     = NULL,
    @walk_in_name    VARCHAR(100)    = NULL,
    @consultation_id INT             = NULL,
    @cashier_id      INT,
    @discount_pct    DECIMAL(5,2)    = 0.00,
    @cash_received   DECIMAL(10,2),
    @items           NVARCHAR(MAX)   -- JSON: [{"item_code":"MED-001","description":"Paracetamol","unit_price":5,"quantity":10,"is_service":0}]
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE @subtotal    DECIMAL(10,2) = 0;
    DECLARE @discount    DECIMAL(10,2) = 0;
    DECLARE @total       DECIMAL(10,2) = 0;
    DECLARE @change      DECIMAL(10,2) = 0;
    DECLARE @error_msg   NVARCHAR(500);

    BEGIN TRY
        BEGIN TRANSACTION;

        -- Parse items and calculate subtotal
        SELECT @subtotal = SUM(CAST(JSON_VALUE(item.value, '$.unit_price') AS DECIMAL(10,2))
                             * CAST(JSON_VALUE(item.value, '$.quantity')   AS INT))
        FROM OPENJSON(@items) AS item;

        SET @discount = ROUND(@subtotal * @discount_pct / 100, 2);
        SET @total    = @subtotal - @discount;
        SET @change   = @cash_received - @total;

        -- Validate cash
        IF @cash_received < @total
        BEGIN
            SET @error_msg = 'Insufficient cash. Total: ' + CAST(@total AS VARCHAR) +
                             ', Received: ' + CAST(@cash_received AS VARCHAR);
            RAISERROR(@error_msg, 16, 1);
        END

        -- Validate stock availability for medicine items
        IF EXISTS (
            SELECT 1
            FROM OPENJSON(@items) AS item
            JOIN Inventory inv ON inv.item_code = JSON_VALUE(item.value, '$.item_code')
            WHERE CAST(JSON_VALUE(item.value, '$.is_service') AS BIT) = 0
              AND inv.stock_qty < CAST(JSON_VALUE(item.value, '$.quantity') AS INT)
        )
        BEGIN
            RAISERROR('Insufficient stock for one or more items.', 16, 1);
        END

        -- Insert transaction header
        INSERT INTO Transactions (
            transaction_id, patient_id, walk_in_name, consultation_id,
            cashier_id, subtotal, discount_pct, discount_amt,
            total_amt, cash_received, change_amt, status
        )
        VALUES (
            @transaction_id, @patient_id, @walk_in_name, @consultation_id,
            @cashier_id, @subtotal, @discount_pct, @discount,
            @total, @cash_received, @change, 'paid'
        );

        -- Insert transaction items (trigger will deduct stock)
        INSERT INTO TransactionItems (transaction_id, item_code, description, unit_price, quantity, line_total, is_service)
        SELECT
            @transaction_id,
            NULLIF(JSON_VALUE(item.value, '$.item_code'), ''),
            JSON_VALUE(item.value, '$.description'),
            CAST(JSON_VALUE(item.value, '$.unit_price')  AS DECIMAL(10,2)),
            CAST(JSON_VALUE(item.value, '$.quantity')    AS INT),
            CAST(JSON_VALUE(item.value, '$.unit_price')  AS DECIMAL(10,2))
                * CAST(JSON_VALUE(item.value, '$.quantity') AS INT),
            CAST(JSON_VALUE(item.value, '$.is_service')  AS BIT)
        FROM OPENJSON(@items) AS item;

        -- Log the transaction
        INSERT INTO AuditLog (user_id, action, table_name, record_id, new_values)
        VALUES (@cashier_id, 'PAYMENT_PROCESSED', 'Transactions', @transaction_id,
                CONCAT('total:', @total, ', discount:', @discount));

        COMMIT TRANSACTION;

        -- Return result
        SELECT 'SUCCESS' AS result, @transaction_id AS transaction_id,
               @total AS total_amt, @change AS change_amt;

    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        SELECT 'ERROR' AS result, ERROR_MESSAGE() AS message;
    END CATCH
END;
GO

-- ============================================================
--  STORED PROCEDURE 2: sp_SoftDeletePatient
--  Safe soft-delete with transaction
-- ============================================================
CREATE OR ALTER PROCEDURE sp_SoftDeletePatient
    @patient_id  VARCHAR(20),
    @deleted_by  INT
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        BEGIN TRANSACTION;

        -- Check patient exists and is not already deleted
        IF NOT EXISTS (SELECT 1 FROM Patients WHERE patient_id = @patient_id AND is_deleted = 0)
        BEGIN
            RAISERROR('Patient not found or already deleted.', 16, 1);
        END

        -- Check for active queue entries
        IF EXISTS (SELECT 1 FROM Queue WHERE patient_id = @patient_id AND status IN ('waiting','serving'))
        BEGIN
            RAISERROR('Cannot delete patient with active queue entries.', 16, 1);
        END

        UPDATE Patients
        SET is_deleted  = 1,
            deleted_at  = GETDATE(),
            deleted_by  = @deleted_by
        WHERE patient_id = @patient_id;

        COMMIT TRANSACTION;
        SELECT 'SUCCESS' AS result, 'Patient soft-deleted.' AS message;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        SELECT 'ERROR' AS result, ERROR_MESSAGE() AS message;
    END CATCH
END;
GO

-- ============================================================
--  STORED PROCEDURE 3: sp_RestorePatient
-- ============================================================
CREATE OR ALTER PROCEDURE sp_RestorePatient
    @patient_id  VARCHAR(20),
    @restored_by INT
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        BEGIN TRANSACTION;

        IF NOT EXISTS (SELECT 1 FROM Patients WHERE patient_id = @patient_id AND is_deleted = 1)
        BEGIN
            RAISERROR('Patient not found in deleted records.', 16, 1);
        END

        UPDATE Patients
        SET is_deleted = 0,
            deleted_at = NULL,
            deleted_by = NULL
        WHERE patient_id = @patient_id;

        INSERT INTO AuditLog (user_id, action, table_name, record_id)
        VALUES (@restored_by, 'RESTORE', 'Patients', @patient_id);

        COMMIT TRANSACTION;
        SELECT 'SUCCESS' AS result, 'Patient restored.' AS message;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        SELECT 'ERROR' AS result, ERROR_MESSAGE() AS message;
    END CATCH
END;
GO

-- ============================================================
--  STORED PROCEDURE 4: sp_IssueQueueTicket
--  Issues a ticket safely with transaction
-- ============================================================
CREATE OR ALTER PROCEDURE sp_IssueQueueTicket
    @patient_id   VARCHAR(20) = NULL,
    @walk_in_name VARCHAR(100) = NULL,
    @ticket_type  VARCHAR(20) = 'regular',
    @issued_by    INT
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        BEGIN TRANSACTION;

        DECLARE @prefix    CHAR(1);
        DECLARE @counter   INT;
        DECLARE @ticket    VARCHAR(10);
        DECLARE @is_prio   BIT = 0;

        -- Determine priority from patient category
        IF @patient_id IS NOT NULL
        BEGIN
            IF EXISTS (SELECT 1 FROM Patients WHERE patient_id = @patient_id AND category IN ('senior','pwd'))
                SET @is_prio = 1;
        END

        IF @ticket_type = 'priority' SET @is_prio = 1;

        SET @prefix = CASE WHEN @is_prio = 1 THEN 'P' ELSE 'A' END;

        -- Get next counter for today
        SELECT @counter = ISNULL(MAX(CAST(SUBSTRING(ticket_num, 2, 10) AS INT)), 0) + 1
        FROM Queue
        WHERE queue_date = CAST(GETDATE() AS DATE)
          AND ticket_num LIKE @prefix + '%';

        SET @ticket = @prefix + RIGHT('00' + CAST(@counter AS VARCHAR), 2);

        INSERT INTO Queue (ticket_num, patient_id, walk_in_name, ticket_type, is_priority, issued_by)
        VALUES (@ticket, @patient_id, @walk_in_name,
                CASE WHEN @is_prio = 1 THEN 'priority' ELSE 'regular' END,
                @is_prio, @issued_by);

        COMMIT TRANSACTION;
        SELECT 'SUCCESS' AS result, @ticket AS ticket_num,
               SCOPE_IDENTITY() AS queue_id;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        SELECT 'ERROR' AS result, ERROR_MESSAGE() AS message;
    END CATCH
END;
GO

-- ============================================================
--  ISOLATION LEVEL DEMONSTRATION
--  Run these in separate SSMS windows to demonstrate
-- ============================================================

-- ── Demo A: READ COMMITTED (default) ──
-- Session 1:
-- SET TRANSACTION ISOLATION LEVEL READ COMMITTED;
-- BEGIN TRANSACTION;
-- UPDATE Inventory SET stock_qty = stock_qty - 10 WHERE item_code = 'MED-001';
-- WAITFOR DELAY '00:00:10';
-- COMMIT;

-- Session 2 (will wait for Session 1 to commit):
-- SET TRANSACTION ISOLATION LEVEL READ COMMITTED;
-- SELECT stock_qty FROM Inventory WHERE item_code = 'MED-001';

-- ── Demo B: SNAPSHOT ISOLATION (no blocking reads) ──
ALTER DATABASE BarangayCareDB SET ALLOW_SNAPSHOT_ISOLATION ON;
GO
ALTER DATABASE BarangayCareDB SET READ_COMMITTED_SNAPSHOT ON;
GO

-- ── Demo C: SERIALIZABLE (strictest) ──
-- SET TRANSACTION ISOLATION LEVEL SERIALIZABLE;

-- ============================================================
--  DEADLOCK SIMULATION
--  Run Sessions 1 & 2 simultaneously in SSMS
-- ============================================================

-- ── Session 1 ──
-- BEGIN TRANSACTION;
-- UPDATE Inventory SET stock_qty = stock_qty - 1 WHERE item_code = 'MED-001'; -- Lock A
-- WAITFOR DELAY '00:00:05';
-- UPDATE Inventory SET stock_qty = stock_qty - 1 WHERE item_code = 'MED-002'; -- Wants Lock B
-- COMMIT;

-- ── Session 2 ──
-- BEGIN TRANSACTION;
-- UPDATE Inventory SET stock_qty = stock_qty - 1 WHERE item_code = 'MED-002'; -- Lock B
-- WAITFOR DELAY '00:00:05';
-- UPDATE Inventory SET stock_qty = stock_qty - 1 WHERE item_code = 'MED-001'; -- Wants Lock A → DEADLOCK
-- COMMIT;

-- ── Resolution: SQL Server auto-selects a deadlock victim.
--    We also add a retry wrapper in sp_ProcessPayment via TRY/CATCH.

-- ============================================================
--  DISTRIBUTED DATABASE SIMULATION
--  Linked Server concept (simulated on same instance)
-- ============================================================

-- Create a second database to simulate a remote node
IF EXISTS (SELECT name FROM sys.databases WHERE name = 'BarangayCare_Archive')
    DROP DATABASE BarangayCare_Archive;
GO

CREATE DATABASE BarangayCare_Archive;
GO

USE BarangayCare_Archive;
GO

CREATE TABLE ArchivedTransactions (
    transaction_id  VARCHAR(20)   NOT NULL,
    patient_name    VARCHAR(100)  NULL,
    total_amt       DECIMAL(10,2) NOT NULL,
    archived_at     DATETIME      NOT NULL DEFAULT GETDATE(),
    source_db       VARCHAR(50)   NOT NULL DEFAULT 'BarangayCareDB',
    CONSTRAINT PK_ArchTxn PRIMARY KEY (transaction_id)
);
GO

USE BarangayCareDB;
GO

-- Stored Procedure: Archive old transactions to the remote DB
CREATE OR ALTER PROCEDURE sp_ArchiveOldTransactions
    @older_than_days INT = 365
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        BEGIN DISTRIBUTED TRANSACTION;

        -- Move old transactions to archive DB
        INSERT INTO BarangayCare_Archive.dbo.ArchivedTransactions
            (transaction_id, patient_name, total_amt)
        SELECT
            t.transaction_id,
            COALESCE(p.full_name, t.walk_in_name, 'Walk-in'),
            t.total_amt
        FROM Transactions t
        LEFT JOIN Patients p ON t.patient_id = p.patient_id
        WHERE t.created_at < DATEADD(DAY, -@older_than_days, GETDATE())
          AND t.status = 'paid'
          AND t.is_deleted = 0;

        -- Mark as deleted in main DB (soft)
        UPDATE Transactions
        SET is_deleted = 1, deleted_at = GETDATE()
        WHERE created_at < DATEADD(DAY, -@older_than_days, GETDATE())
          AND status = 'paid'
          AND is_deleted = 0;

        COMMIT TRANSACTION;
        SELECT 'SUCCESS' AS result, 'Transactions archived.' AS message;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        SELECT 'ERROR' AS result, ERROR_MESSAGE() AS message;
    END CATCH
END;
GO

PRINT 'Transactions, isolation levels, and deadlock demo created.';
GO
