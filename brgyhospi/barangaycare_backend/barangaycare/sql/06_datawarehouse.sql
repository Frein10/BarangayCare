-- ============================================================
--  BarangayCareDB  |  06_datawarehouse.sql
--  Star Schema + OLAP Reporting
-- ============================================================

USE BarangayCareDB;
GO

-- ============================================================
--  STAR SCHEMA DESIGN
--
--                    DimDate
--                      |
--  DimPatient ── FactSales ── DimMedicine
--                      |
--                  DimCashier
--
-- ============================================================

-- ── DIMENSION 1: DimDate ───────────────────────────────────
CREATE TABLE DimDate (
    date_key        INT             NOT NULL,   -- YYYYMMDD
    full_date       DATE            NOT NULL,
    day_of_week     TINYINT         NOT NULL,
    day_name        VARCHAR(10)     NOT NULL,
    day_of_month    TINYINT         NOT NULL,
    week_of_year    TINYINT         NOT NULL,
    month_num       TINYINT         NOT NULL,
    month_name      VARCHAR(10)     NOT NULL,
    quarter         TINYINT         NOT NULL,
    year            SMALLINT        NOT NULL,
    is_weekend      BIT             NOT NULL,
    CONSTRAINT PK_DimDate PRIMARY KEY CLUSTERED (date_key)
);
GO

-- Populate DimDate for 2024-2030
WITH DateSeries AS (
    SELECT CAST('2024-01-01' AS DATE) AS d
    UNION ALL
    SELECT DATEADD(DAY, 1, d) FROM DateSeries WHERE d < '2030-12-31'
)
INSERT INTO DimDate
SELECT
    CAST(FORMAT(d, 'yyyyMMdd') AS INT),
    d,
    DATEPART(WEEKDAY, d),
    DATENAME(WEEKDAY, d),
    DAY(d),
    DATEPART(WEEK, d),
    MONTH(d),
    DATENAME(MONTH, d),
    DATEPART(QUARTER, d),
    YEAR(d),
    CASE WHEN DATEPART(WEEKDAY, d) IN (1,7) THEN 1 ELSE 0 END
FROM DateSeries
OPTION (MAXRECURSION 5000);
GO

-- ── DIMENSION 2: DimPatient ────────────────────────────────
CREATE TABLE DimPatient (
    patient_key     INT IDENTITY(1,1) NOT NULL,
    patient_id      VARCHAR(20)       NOT NULL,
    full_name       VARCHAR(100)      NOT NULL,
    gender          VARCHAR(10)       NOT NULL,
    category        VARCHAR(20)       NOT NULL,
    age_group       VARCHAR(20)       NOT NULL,
    CONSTRAINT PK_DimPatient PRIMARY KEY CLUSTERED (patient_key)
);
GO

-- ── DIMENSION 3: DimMedicine ───────────────────────────────
CREATE TABLE DimMedicine (
    medicine_key    INT IDENTITY(1,1) NOT NULL,
    item_code       VARCHAR(20)       NOT NULL,
    item_name       VARCHAR(100)      NOT NULL,
    category_name   VARCHAR(100)      NOT NULL,
    supplier_name   VARCHAR(100)      NOT NULL,
    CONSTRAINT PK_DimMedicine PRIMARY KEY CLUSTERED (medicine_key)
);
GO

-- ── DIMENSION 4: DimCashier ────────────────────────────────
CREATE TABLE DimCashier (
    cashier_key     INT IDENTITY(1,1) NOT NULL,
    user_id         INT               NOT NULL,
    username        VARCHAR(50)       NOT NULL,
    full_name       VARCHAR(100)      NOT NULL,
    CONSTRAINT PK_DimCashier PRIMARY KEY CLUSTERED (cashier_key)
);
GO

-- ── FACT TABLE: FactSales ──────────────────────────────────
CREATE TABLE FactSales (
    sale_key        INT IDENTITY(1,1) NOT NULL,
    date_key        INT               NOT NULL,
    patient_key     INT               NULL,
    cashier_key     INT               NOT NULL,
    medicine_key    INT               NULL,
    transaction_id  VARCHAR(20)       NOT NULL,
    quantity        INT               NOT NULL DEFAULT 1,
    unit_price      DECIMAL(10,2)     NOT NULL,
    line_total      DECIMAL(10,2)     NOT NULL,
    discount_amt    DECIMAL(10,2)     NOT NULL DEFAULT 0,
    net_total       DECIMAL(10,2)     NOT NULL,
    is_service      BIT               NOT NULL DEFAULT 0,
    CONSTRAINT PK_FactSales PRIMARY KEY CLUSTERED (sale_key),
    CONSTRAINT FK_Fact_Date     FOREIGN KEY (date_key)     REFERENCES DimDate(date_key),
    CONSTRAINT FK_Fact_Patient  FOREIGN KEY (patient_key)  REFERENCES DimPatient(patient_key),
    CONSTRAINT FK_Fact_Cashier  FOREIGN KEY (cashier_key)  REFERENCES DimCashier(cashier_key),
    CONSTRAINT FK_Fact_Medicine FOREIGN KEY (medicine_key) REFERENCES DimMedicine(medicine_key)
);
GO

-- Non-clustered indexes on fact table for OLAP queries
CREATE NONCLUSTERED INDEX IX_Fact_DateKey     ON FactSales (date_key);
CREATE NONCLUSTERED INDEX IX_Fact_PatientKey  ON FactSales (patient_key);
CREATE NONCLUSTERED INDEX IX_Fact_MedKey      ON FactSales (medicine_key);
CREATE NONCLUSTERED INDEX IX_Fact_CashierKey  ON FactSales (cashier_key);
GO

-- ============================================================
--  ETL PROCEDURE: sp_ETL_LoadWarehouse
--  Loads operational data into the star schema
-- ============================================================
CREATE OR ALTER PROCEDURE sp_ETL_LoadWarehouse
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        BEGIN TRANSACTION;

        -- Load DimPatient (upsert)
        MERGE DimPatient AS target
        USING (
            SELECT
                patient_id, full_name, gender, category,
                CASE
                    WHEN DATEDIFF(YEAR, dob, GETDATE()) < 18 THEN 'Pediatric'
                    WHEN DATEDIFF(YEAR, dob, GETDATE()) < 60 THEN 'Adult'
                    ELSE 'Senior'
                END AS age_group
            FROM Patients WHERE is_deleted = 0
        ) AS source ON target.patient_id = source.patient_id
        WHEN NOT MATCHED THEN
            INSERT (patient_id, full_name, gender, category, age_group)
            VALUES (source.patient_id, source.full_name, source.gender, source.category, source.age_group);

        -- Load DimMedicine
        MERGE DimMedicine AS target
        USING (
            SELECT i.item_code, i.item_name, mc.category_name, s.supplier_name
            FROM Inventory i
            JOIN MedicineCategories mc ON i.category_id = mc.category_id
            JOIN Suppliers s ON i.supplier_id = s.supplier_id
            WHERE i.is_deleted = 0
        ) AS source ON target.item_code = source.item_code
        WHEN NOT MATCHED THEN
            INSERT (item_code, item_name, category_name, supplier_name)
            VALUES (source.item_code, source.item_name, source.category_name, source.supplier_name);

        -- Load DimCashier
        MERGE DimCashier AS target
        USING (
            SELECT user_id, username, full_name FROM Users WHERE is_deleted = 0
        ) AS source ON target.user_id = source.user_id
        WHEN NOT MATCHED THEN
            INSERT (user_id, username, full_name)
            VALUES (source.user_id, source.username, source.full_name);

        -- Load FactSales (only new records not yet in warehouse)
        INSERT INTO FactSales (date_key, patient_key, cashier_key, medicine_key,
                               transaction_id, quantity, unit_price, line_total,
                               discount_amt, net_total, is_service)
        SELECT
            CAST(FORMAT(t.created_at, 'yyyyMMdd') AS INT),
            dp.patient_key,
            dc.cashier_key,
            dm.medicine_key,
            ti.transaction_id,
            ti.quantity,
            ti.unit_price,
            ti.line_total,
            ROUND(ti.line_total * t.discount_pct / 100, 2),
            ROUND(ti.line_total * (1 - t.discount_pct / 100), 2),
            ti.is_service
        FROM TransactionItems ti
        JOIN Transactions t       ON ti.transaction_id  = t.transaction_id
        LEFT JOIN DimPatient dp   ON t.patient_id       = dp.patient_id
        JOIN DimCashier dc        ON t.cashier_id       = dc.user_id
        LEFT JOIN DimMedicine dm  ON ti.item_code       = dm.item_code
        WHERE t.status = 'paid'
          AND t.is_deleted = 0
          AND ti.transaction_id NOT IN (SELECT DISTINCT transaction_id FROM FactSales);

        COMMIT TRANSACTION;
        SELECT 'SUCCESS' AS result, 'Warehouse loaded.' AS message;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        SELECT 'ERROR' AS result, ERROR_MESSAGE() AS message;
    END CATCH
END;
GO

-- ============================================================
--  OLAP QUERIES
-- ============================================================

-- ── OLAP 1: Revenue by Month and Quarter (ROLLUP) ──────────
CREATE OR ALTER VIEW vw_OLAP_RevenueRollup AS
SELECT
    d.year,
    d.quarter,
    d.month_name,
    SUM(f.net_total)   AS net_revenue,
    SUM(f.quantity)    AS items_sold,
    COUNT(DISTINCT f.transaction_id) AS transactions
FROM FactSales f
JOIN DimDate d ON f.date_key = d.date_key
GROUP BY ROLLUP (d.year, d.quarter, d.month_name);
GO

-- ── OLAP 2: Revenue by Medicine Category (CUBE) ────────────
CREATE OR ALTER VIEW vw_OLAP_RevenueCube AS
SELECT
    dm.category_name,
    d.month_name,
    d.year,
    SUM(f.net_total)  AS revenue,
    SUM(f.quantity)   AS qty_sold
FROM FactSales f
JOIN DimDate d     ON f.date_key     = d.date_key
JOIN DimMedicine dm ON f.medicine_key = dm.medicine_key
WHERE f.is_service = 0
GROUP BY CUBE (dm.category_name, d.month_name, d.year);
GO

-- ── OLAP 3: Top Medicines by Revenue (RANK) ────────────────
CREATE OR ALTER VIEW vw_OLAP_TopMedicinesRank AS
SELECT
    dm.item_name,
    dm.category_name,
    SUM(f.net_total)  AS total_revenue,
    SUM(f.quantity)   AS total_qty,
    RANK() OVER (ORDER BY SUM(f.net_total) DESC) AS revenue_rank,
    DENSE_RANK() OVER (PARTITION BY dm.category_name ORDER BY SUM(f.net_total) DESC) AS category_rank
FROM FactSales f
JOIN DimMedicine dm ON f.medicine_key = dm.medicine_key
WHERE f.is_service = 0
GROUP BY dm.item_name, dm.category_name;
GO

-- ── OLAP 4: Patient Category Sales Analysis ────────────────
CREATE OR ALTER VIEW vw_OLAP_PatientCategorySales AS
SELECT
    dp.category,
    dp.age_group,
    d.year,
    d.quarter,
    COUNT(DISTINCT f.transaction_id) AS visits,
    SUM(f.net_total)                 AS revenue,
    AVG(f.net_total)                 AS avg_per_visit
FROM FactSales f
JOIN DimPatient dp ON f.patient_key = dp.patient_key
JOIN DimDate d     ON f.date_key    = d.date_key
GROUP BY dp.category, dp.age_group, d.year, d.quarter;
GO

-- ── OLAP 5: Cashier Performance ────────────────────────────
CREATE OR ALTER VIEW vw_OLAP_CashierPerformance AS
SELECT
    dc.full_name                     AS cashier_name,
    d.month_name,
    d.year,
    COUNT(DISTINCT f.transaction_id) AS txn_count,
    SUM(f.net_total)                 AS total_processed,
    AVG(f.net_total)                 AS avg_txn_value,
    RANK() OVER (PARTITION BY d.year, d.month_name ORDER BY SUM(f.net_total) DESC) AS monthly_rank
FROM FactSales f
JOIN DimCashier dc ON f.cashier_key = dc.cashier_key
JOIN DimDate d     ON f.date_key    = d.date_key
GROUP BY dc.full_name, d.month_name, d.year;
GO

PRINT 'Data Warehouse and OLAP views created successfully.';
GO
