-- ============================================================
--  BarangayCareDB  |  01_schema.sql
--  Database Schema  -  3NF Normalized
--  Platform: MS SQL Server 2022
-- ============================================================

USE master;
GO

IF EXISTS (SELECT name FROM sys.databases WHERE name = 'BarangayCareDB')
    DROP DATABASE BarangayCareDB;
GO

CREATE DATABASE BarangayCareDB;
GO

USE BarangayCareDB;
GO

-- ============================================================
--  TABLE 1: Roles
-- ============================================================
CREATE TABLE Roles (
    role_id     INT IDENTITY(1,1)   NOT NULL,
    role_name   VARCHAR(50)         NOT NULL,
    description VARCHAR(200)        NULL,
    CONSTRAINT PK_Roles PRIMARY KEY CLUSTERED (role_id),
    CONSTRAINT UQ_Roles_Name UNIQUE (role_name),
    CONSTRAINT CK_Roles_Name CHECK (role_name IN ('admin','receptionist','doctor','pharmacist'))
);
GO

-- ============================================================
--  TABLE 2: Users
-- ============================================================
CREATE TABLE Users (
    user_id      INT IDENTITY(1,1)  NOT NULL,
    username     VARCHAR(50)        NOT NULL,
    full_name    VARCHAR(100)       NOT NULL,
    password_hash VARCHAR(256)      NOT NULL,
    role_id      INT                NOT NULL,
    status       VARCHAR(20)        NOT NULL DEFAULT 'active',
    last_login   DATETIME           NULL,
    created_at   DATETIME           NOT NULL DEFAULT GETDATE(),
    is_deleted   BIT                NOT NULL DEFAULT 0,
    deleted_at   DATETIME           NULL,
    CONSTRAINT PK_Users PRIMARY KEY CLUSTERED (user_id),
    CONSTRAINT UQ_Users_Username UNIQUE (username),
    CONSTRAINT FK_Users_Roles FOREIGN KEY (role_id) REFERENCES Roles(role_id),
    CONSTRAINT CK_Users_Status CHECK (status IN ('active','inactive','suspended'))
);
GO

-- ============================================================
--  TABLE 3: Patients
-- ============================================================
CREATE TABLE Patients (
    patient_id   VARCHAR(20)        NOT NULL,
    full_name    VARCHAR(100)       NOT NULL,
    dob          DATE               NOT NULL,
    gender       VARCHAR(10)        NOT NULL,
    contact      VARCHAR(20)        NULL,
    address      VARCHAR(300)       NULL,
    category     VARCHAR(20)        NOT NULL DEFAULT 'regular',
    med_history  NVARCHAR(MAX)      NULL,
    last_visit   DATE               NULL,
    created_at   DATETIME           NOT NULL DEFAULT GETDATE(),
    created_by   INT                NULL,
    is_deleted   BIT                NOT NULL DEFAULT 0,
    deleted_at   DATETIME           NULL,
    deleted_by   INT                NULL,
    CONSTRAINT PK_Patients PRIMARY KEY CLUSTERED (patient_id),
    CONSTRAINT FK_Patients_CreatedBy FOREIGN KEY (created_by) REFERENCES Users(user_id),
    CONSTRAINT FK_Patients_DeletedBy FOREIGN KEY (deleted_by) REFERENCES Users(user_id),
    CONSTRAINT CK_Patients_Gender CHECK (gender IN ('Male','Female','Other')),
    CONSTRAINT CK_Patients_Category CHECK (category IN ('regular','senior','pwd'))
);
GO

-- ============================================================
--  TABLE 4: Queue
-- ============================================================
CREATE TABLE Queue (
    queue_id     INT IDENTITY(1,1)  NOT NULL,
    ticket_num   VARCHAR(10)        NOT NULL,
    patient_id   VARCHAR(20)        NULL,
    walk_in_name VARCHAR(100)       NULL,
    ticket_type  VARCHAR(20)        NOT NULL DEFAULT 'regular',
    is_priority  BIT                NOT NULL DEFAULT 0,
    status       VARCHAR(20)        NOT NULL DEFAULT 'waiting',
    issued_by    INT                NULL,
    issued_at    DATETIME           NOT NULL DEFAULT GETDATE(),
    served_at    DATETIME           NULL,
    done_at      DATETIME           NULL,
    queue_date   DATE               NOT NULL DEFAULT CAST(GETDATE() AS DATE),
    CONSTRAINT PK_Queue PRIMARY KEY CLUSTERED (queue_id),
    CONSTRAINT FK_Queue_Patient FOREIGN KEY (patient_id) REFERENCES Patients(patient_id),
    CONSTRAINT FK_Queue_IssuedBy FOREIGN KEY (issued_by) REFERENCES Users(user_id),
    CONSTRAINT CK_Queue_Status CHECK (status IN ('waiting','serving','done','cancelled')),
    CONSTRAINT CK_Queue_Type CHECK (ticket_type IN ('regular','priority')),
    CONSTRAINT CK_Queue_Name CHECK (patient_id IS NOT NULL OR walk_in_name IS NOT NULL)
);
GO

-- ============================================================
--  TABLE 5: Consultations
-- ============================================================
CREATE TABLE Consultations (
    consultation_id  INT IDENTITY(1,1) NOT NULL,
    queue_id         INT               NOT NULL,
    patient_id       VARCHAR(20)       NOT NULL,
    doctor_id        INT               NOT NULL,
    chief_complaint  NVARCHAR(500)     NULL,
    diagnosis        NVARCHAR(500)     NULL,
    doctor_notes     NVARCHAR(MAX)     NULL,
    status           VARCHAR(20)       NOT NULL DEFAULT 'ongoing',
    started_at       DATETIME          NOT NULL DEFAULT GETDATE(),
    completed_at     DATETIME          NULL,
    is_deleted       BIT               NOT NULL DEFAULT 0,
    CONSTRAINT PK_Consultations PRIMARY KEY CLUSTERED (consultation_id),
    CONSTRAINT FK_Consult_Queue FOREIGN KEY (queue_id) REFERENCES Queue(queue_id),
    CONSTRAINT FK_Consult_Patient FOREIGN KEY (patient_id) REFERENCES Patients(patient_id),
    CONSTRAINT FK_Consult_Doctor FOREIGN KEY (doctor_id) REFERENCES Users(user_id),
    CONSTRAINT CK_Consult_Status CHECK (status IN ('ongoing','completed','cancelled'))
);
GO

-- ============================================================
--  TABLE 6: Prescription Items
-- ============================================================
CREATE TABLE PrescriptionItems (
    prescription_id  INT IDENTITY(1,1) NOT NULL,
    consultation_id  INT               NOT NULL,
    medicine_name    VARCHAR(100)      NOT NULL,
    dosage           VARCHAR(200)      NULL,
    duration         VARCHAR(100)      NULL,
    CONSTRAINT PK_Prescription PRIMARY KEY CLUSTERED (prescription_id),
    CONSTRAINT FK_Presc_Consult FOREIGN KEY (consultation_id) REFERENCES Consultations(consultation_id)
);
GO

-- ============================================================
--  TABLE 7: Suppliers  (3NF - extracted from Inventory)
-- ============================================================
CREATE TABLE Suppliers (
    supplier_id   INT IDENTITY(1,1)  NOT NULL,
    supplier_name VARCHAR(100)       NOT NULL,
    contact       VARCHAR(100)       NULL,
    address       VARCHAR(200)       NULL,
    is_deleted    BIT                NOT NULL DEFAULT 0,
    CONSTRAINT PK_Suppliers PRIMARY KEY CLUSTERED (supplier_id),
    CONSTRAINT UQ_Supplier_Name UNIQUE (supplier_name)
);
GO

-- ============================================================
--  TABLE 8: MedicineCategories  (3NF - extracted from Inventory)
-- ============================================================
CREATE TABLE MedicineCategories (
    category_id   INT IDENTITY(1,1)  NOT NULL,
    category_name VARCHAR(100)       NOT NULL,
    description   VARCHAR(200)       NULL,
    CONSTRAINT PK_MedCategories PRIMARY KEY CLUSTERED (category_id),
    CONSTRAINT UQ_MedCategory_Name UNIQUE (category_name)
);
GO

-- ============================================================
--  TABLE 9: Inventory
-- ============================================================
CREATE TABLE Inventory (
    item_code    VARCHAR(20)         NOT NULL,
    item_name    VARCHAR(100)        NOT NULL,
    category_id  INT                 NOT NULL,
    supplier_id  INT                 NOT NULL,
    stock_qty    INT                 NOT NULL DEFAULT 0,
    threshold    INT                 NOT NULL DEFAULT 20,
    unit_price   DECIMAL(10,2)       NOT NULL DEFAULT 0.00,
    expiry_date  DATE                NULL,
    status       VARCHAR(20)         NOT NULL DEFAULT 'instock',
    created_at   DATETIME            NOT NULL DEFAULT GETDATE(),
    updated_at   DATETIME            NOT NULL DEFAULT GETDATE(),
    is_deleted   BIT                 NOT NULL DEFAULT 0,
    deleted_at   DATETIME            NULL,
    CONSTRAINT PK_Inventory PRIMARY KEY CLUSTERED (item_code),
    CONSTRAINT FK_Inv_Category FOREIGN KEY (category_id) REFERENCES MedicineCategories(category_id),
    CONSTRAINT FK_Inv_Supplier FOREIGN KEY (supplier_id) REFERENCES Suppliers(supplier_id),
    CONSTRAINT CK_Inv_Stock CHECK (stock_qty >= 0),
    CONSTRAINT CK_Inv_Price CHECK (unit_price >= 0),
    CONSTRAINT CK_Inv_Status CHECK (status IN ('instock','lowstock','critical'))
);
GO

-- ============================================================
--  TABLE 10: Transactions
-- ============================================================
CREATE TABLE Transactions (
    transaction_id   VARCHAR(20)      NOT NULL,
    patient_id       VARCHAR(20)      NULL,
    walk_in_name     VARCHAR(100)     NULL,
    consultation_id  INT              NULL,
    cashier_id       INT              NOT NULL,
    subtotal         DECIMAL(10,2)    NOT NULL DEFAULT 0.00,
    discount_pct     DECIMAL(5,2)     NOT NULL DEFAULT 0.00,
    discount_amt     DECIMAL(10,2)    NOT NULL DEFAULT 0.00,
    total_amt        DECIMAL(10,2)    NOT NULL DEFAULT 0.00,
    cash_received    DECIMAL(10,2)    NOT NULL DEFAULT 0.00,
    change_amt       DECIMAL(10,2)    NOT NULL DEFAULT 0.00,
    status           VARCHAR(20)      NOT NULL DEFAULT 'paid',
    created_at       DATETIME         NOT NULL DEFAULT GETDATE(),
    is_deleted       BIT              NOT NULL DEFAULT 0,
    deleted_at       DATETIME         NULL,
    CONSTRAINT PK_Transactions PRIMARY KEY CLUSTERED (transaction_id),
    CONSTRAINT FK_Txn_Patient FOREIGN KEY (patient_id) REFERENCES Patients(patient_id),
    CONSTRAINT FK_Txn_Cashier FOREIGN KEY (cashier_id) REFERENCES Users(user_id),
    CONSTRAINT FK_Txn_Consult FOREIGN KEY (consultation_id) REFERENCES Consultations(consultation_id),
    CONSTRAINT CK_Txn_Amounts CHECK (subtotal >= 0 AND total_amt >= 0 AND cash_received >= 0),
    CONSTRAINT CK_Txn_Status CHECK (status IN ('paid','refunded','void'))
);
GO

-- ============================================================
--  TABLE 11: TransactionItems
-- ============================================================
CREATE TABLE TransactionItems (
    item_id          INT IDENTITY(1,1) NOT NULL,
    transaction_id   VARCHAR(20)       NOT NULL,
    item_code        VARCHAR(20)       NULL,
    description      VARCHAR(200)      NOT NULL,
    unit_price       DECIMAL(10,2)     NOT NULL,
    quantity         INT               NOT NULL DEFAULT 1,
    line_total       DECIMAL(10,2)     NOT NULL,
    is_service       BIT               NOT NULL DEFAULT 0,
    CONSTRAINT PK_TxnItems PRIMARY KEY CLUSTERED (item_id),
    CONSTRAINT FK_TxnItem_Txn FOREIGN KEY (transaction_id) REFERENCES Transactions(transaction_id),
    CONSTRAINT FK_TxnItem_Inv FOREIGN KEY (item_code) REFERENCES Inventory(item_code),
    CONSTRAINT CK_TxnItem_Qty CHECK (quantity > 0),
    CONSTRAINT CK_TxnItem_Price CHECK (unit_price >= 0)
);
GO

-- ============================================================
--  TABLE 12: Staff
-- ============================================================
CREATE TABLE Staff (
    staff_id       VARCHAR(20)        NOT NULL,
    full_name      VARCHAR(100)       NOT NULL,
    role           VARCHAR(50)        NOT NULL,
    specialization VARCHAR(100)       NULL,
    contact        VARCHAR(20)        NULL,
    schedule       VARCHAR(100)       NULL,
    status         VARCHAR(20)        NOT NULL DEFAULT 'active',
    user_id        INT                NULL,
    created_at     DATETIME           NOT NULL DEFAULT GETDATE(),
    is_deleted     BIT                NOT NULL DEFAULT 0,
    deleted_at     DATETIME           NULL,
    deleted_by     INT                NULL,
    CONSTRAINT PK_Staff PRIMARY KEY CLUSTERED (staff_id),
    CONSTRAINT FK_Staff_User FOREIGN KEY (user_id) REFERENCES Users(user_id),
    CONSTRAINT FK_Staff_DeletedBy FOREIGN KEY (deleted_by) REFERENCES Users(user_id),
    CONSTRAINT CK_Staff_Status CHECK (status IN ('active','off','leave'))
);
GO

-- ============================================================
--  TABLE 13: AuditLog  (tracks all important actions)
-- ============================================================
CREATE TABLE AuditLog (
    log_id       INT IDENTITY(1,1)   NOT NULL,
    user_id      INT                 NULL,
    action       VARCHAR(50)         NOT NULL,
    table_name   VARCHAR(50)         NOT NULL,
    record_id    VARCHAR(50)         NULL,
    old_values   NVARCHAR(MAX)       NULL,
    new_values   NVARCHAR(MAX)       NULL,
    ip_address   VARCHAR(50)         NULL,
    logged_at    DATETIME            NOT NULL DEFAULT GETDATE(),
    CONSTRAINT PK_AuditLog PRIMARY KEY CLUSTERED (log_id),
    CONSTRAINT FK_Audit_User FOREIGN KEY (user_id) REFERENCES Users(user_id)
);
GO

-- ============================================================
--  TABLE 14: InventoryLog  (tracks all stock movements)
-- ============================================================
CREATE TABLE InventoryLog (
    log_id       INT IDENTITY(1,1)   NOT NULL,
    item_code    VARCHAR(20)         NOT NULL,
    change_type  VARCHAR(20)         NOT NULL,
    qty_before   INT                 NOT NULL,
    qty_change   INT                 NOT NULL,
    qty_after    INT                 NOT NULL,
    reference_id VARCHAR(50)         NULL,
    notes        VARCHAR(200)        NULL,
    changed_by   INT                 NULL,
    changed_at   DATETIME            NOT NULL DEFAULT GETDATE(),
    CONSTRAINT PK_InvLog PRIMARY KEY CLUSTERED (log_id),
    CONSTRAINT FK_InvLog_Item FOREIGN KEY (item_code) REFERENCES Inventory(item_code),
    CONSTRAINT FK_InvLog_User FOREIGN KEY (changed_by) REFERENCES Users(user_id),
    CONSTRAINT CK_InvLog_Type CHECK (change_type IN ('sale','restock','adjustment','expired','void'))
);
GO

PRINT 'Schema created successfully.';
GO
