-- ============================================================
--  BarangayCareDB  |  07_seed.sql
--  Sample Data (mirrors existing JS state data)
-- ============================================================

USE BarangayCareDB;
GO

-- ── ROLES ──────────────────────────────────────────────────
INSERT INTO Roles (role_name, description) VALUES
('admin',        'Full system access'),
('receptionist', 'Patient registration and queue management'),
('doctor',       'Consultation and prescription'),
('pharmacist',   'Inventory and billing');
GO

-- ── USERS (passwords are SHA-256 of plain text for demo) ───
-- Actual PHP will use password_hash() / password_verify()
INSERT INTO Users (username, full_name, password_hash, role_id, status) VALUES
('admin',    'Administrator',    'admin123',    1, 'active'),
('drsmith',  'Dr. John Smith',   'doctor123',   3, 'active'),
('recep1',   'Maria Reyes',      'recep123',    2, 'active'),
('pharm1',   'Carlos Tan',       'pharm123',    4, 'active'),
('drcruz',   'Dr. Ana Cruz',     'doctor123',   3, 'active'),
('recep2',   'Josie Santos',     'recep123',    2, 'active');
GO

-- ── MEDICINE CATEGORIES ────────────────────────────────────
INSERT INTO MedicineCategories (category_name, description) VALUES
('Analgesic',      'Pain relievers'),
('Antibiotic',     'Bacterial infection treatment'),
('Antihypertensive','Blood pressure medication'),
('Antidiabetic',   'Diabetes medication'),
('Vitamin',        'Vitamins and supplements'),
('Antihistamine',  'Allergy medication'),
('Antiseptic',     'Wound care and disinfectants'),
('Antacid',        'Stomach acid reducers'),
('Service',        'Medical procedures and consultations');
GO

-- ── SUPPLIERS ──────────────────────────────────────────────
INSERT INTO Suppliers (supplier_name, contact, address) VALUES
('MedPharm Supply',      '09171234567', 'Laoag City, Ilocos Norte'),
('NorthMed Distributors','09281234567', 'Vigan City, Ilocos Sur'),
('PhilHealth Supplies',  '09391234567', 'San Fernando, La Union'),
('Generic Pharma Inc.',  '09451234567', 'Manila, NCR');
GO

-- ── PATIENTS ───────────────────────────────────────────────
INSERT INTO Patients (patient_id, full_name, dob, gender, contact, address, category, med_history, last_visit, created_by) VALUES
('PT-0001', 'Juan dela Cruz',    '1958-03-15', 'Male',   '09171112222', 'Brgy. 1, Bacarra, IN',  'senior',  'Hypertension, Diabetes',    '2025-05-20', 1),
('PT-0002', 'Maria Santos',      '1990-07-22', 'Female', '09282223333', 'Brgy. 2, Pasuquin, IN', 'regular', 'None',                       '2025-05-21', 3),
('PT-0003', 'Pedro Reyes',       '1945-11-08', 'Male',   '09393334444', 'Brgy. 3, Burgos, IN',   'senior',  'Arthritis, Hypertension',   '2025-05-19', 3),
('PT-0004', 'Ana Bautista',      '2001-05-30', 'Female', '09454445555', 'Brgy. 4, Paoay, IN',    'pwd',     'Asthma',                     '2025-05-22', 3),
('PT-0005', 'Jose Fernandez',    '1985-09-14', 'Male',   '09565556666', 'Brgy. 5, Laoag, IN',    'regular', 'None',                       '2025-05-18', 3),
('PT-0006', 'Rosa Villanueva',   '1970-01-25', 'Female', '09676667777', 'Brgy. 6, Sarrat, IN',   'senior',  'Diabetes Type 2',            '2025-05-17', 3),
('PT-0007', 'Carlos Mendoza',    '1995-04-12', 'Male',   '09787778888', 'Brgy. 7, Badoc, IN',    'regular', 'None',                       '2025-05-23', 3),
('PT-0008', 'Lita Aquino',       '1960-08-03', 'Female', '09898889999', 'Brgy. 8, Vintar, IN',   'senior',  'Hypertension, Stroke Hx',   '2025-05-16', 3);
GO

-- ── INVENTORY ──────────────────────────────────────────────
INSERT INTO Inventory (item_code, item_name, category_id, supplier_id, stock_qty, threshold, unit_price, expiry_date, status) VALUES
('MED-001', 'Paracetamol 500mg',        1, 1,  150, 20, 5.00,   '2026-12-31', 'instock'),
('MED-002', 'Amoxicillin 500mg',        2, 1,   80, 20, 12.00,  '2026-06-30', 'instock'),
('MED-003', 'Amlodipine 5mg',           3, 2,   45, 20, 8.50,   '2026-09-30', 'instock'),
('MED-004', 'Metformin 500mg',          4, 2,   15, 20, 7.00,   '2026-08-31', 'lowstock'),
('MED-005', 'Vitamin C 500mg',          5, 3,  200, 30, 3.00,   '2027-01-31', 'instock'),
('MED-006', 'Cetirizine 10mg',          6, 3,   18, 20, 6.00,   '2026-07-31', 'lowstock'),
('MED-007', 'Betadine Solution 60ml',   7, 4,   30, 10, 45.00,  '2026-11-30', 'instock'),
('MED-008', 'Omeprazole 20mg',          8, 4,    4, 20, 9.00,   '2026-05-31', 'critical'),
('MED-009', 'Ibuprofen 400mg',          1, 1,   60, 20, 6.00,   '2026-10-31', 'instock'),
('MED-010', 'Losartan 50mg',            3, 2,   25, 20, 11.00,  '2026-09-30', 'instock'),
('SVC-001', 'Consultation Fee',         9, 1,  999, 0,  150.00, NULL,         'instock'),
('SVC-002', 'Blood Pressure Check',     9, 1,  999, 0,  50.00,  NULL,         'instock'),
('SVC-003', 'Blood Sugar Test',         9, 1,  999, 0,  80.00,  NULL,         'instock');
GO

-- ── STAFF ──────────────────────────────────────────────────
INSERT INTO Staff (staff_id, full_name, role, specialization, contact, schedule, status, user_id) VALUES
('STF-001', 'Dr. John Smith',  'Doctor',      'General Medicine',  '09171234567', 'Mon-Fri 8AM-5PM',  'active', 2),
('STF-002', 'Maria Reyes',     'Receptionist','Front Desk',        '09282345678', 'Mon-Fri 8AM-5PM',  'active', 3),
('STF-003', 'Carlos Tan',      'Pharmacist',  'Dispensing',        '09393456789', 'Mon-Sat 8AM-5PM',  'active', 4),
('STF-004', 'Dr. Ana Cruz',    'Doctor',      'Pediatrics',        '09454567890', 'Tue-Sat 9AM-6PM',  'active', 5),
('STF-005', 'Josie Santos',    'Receptionist','Scheduling',        '09565678901', 'Mon-Fri 8AM-5PM',  'active', 6),
('STF-006', 'Ben Valdez',      'Nurse',       'Patient Care',      '09676789012', 'Mon-Fri 8AM-5PM',  'active', NULL);
GO

-- ── QUEUE (today sample) ───────────────────────────────────
INSERT INTO Queue (ticket_num, patient_id, ticket_type, is_priority, status, issued_by, queue_date) VALUES
('P01', 'PT-0001', 'priority', 1, 'done',    3, CAST(GETDATE() AS DATE)),
('P02', 'PT-0003', 'priority', 1, 'done',    3, CAST(GETDATE() AS DATE)),
('A01', 'PT-0002', 'regular',  0, 'done',    3, CAST(GETDATE() AS DATE)),
('A02', 'PT-0005', 'regular',  0, 'serving', 3, CAST(GETDATE() AS DATE)),
('A03', 'PT-0007', 'regular',  0, 'waiting', 3, CAST(GETDATE() AS DATE));
GO

-- ── CONSULTATIONS ──────────────────────────────────────────
INSERT INTO Consultations (queue_id, patient_id, doctor_id, chief_complaint, diagnosis, doctor_notes, status, completed_at) VALUES
(1, 'PT-0001', 2, 'Headache and dizziness',     'Hypertensive urgency',      'Advised rest and medication adherence.',        'completed', DATEADD(HOUR, -3, GETDATE())),
(2, 'PT-0003', 2, 'Joint pain',                 'Osteoarthritis, Bilateral', 'Prescribed analgesic and warm compress.',       'completed', DATEADD(HOUR, -2, GETDATE())),
(3, 'PT-0002', 2, 'Fever and body aches',       'Viral URI',                 'OTC paracetamol, fluids, rest.',               'completed', DATEADD(HOUR, -1, GETDATE()));
GO

-- ── PRESCRIPTION ITEMS ─────────────────────────────────────
INSERT INTO PrescriptionItems (consultation_id, medicine_name, dosage, duration) VALUES
(1, 'Amlodipine 5mg',    '1 tablet once daily',          '30 days'),
(1, 'Losartan 50mg',     '1 tablet once daily AM',       '30 days'),
(2, 'Ibuprofen 400mg',   '1 tablet 3x daily after meals','7 days'),
(2, 'Vitamin C 500mg',   '1 tablet once daily',          '30 days'),
(3, 'Paracetamol 500mg', '1 tablet every 4-6 hours PRN', '5 days');
GO

-- ── TRANSACTIONS ───────────────────────────────────────────
INSERT INTO Transactions (transaction_id, patient_id, consultation_id, cashier_id, subtotal, discount_pct, discount_amt, total_amt, cash_received, change_amt, status) VALUES
('TXN-20250526-001', 'PT-0001', 1, 4, 518.00, 20.00, 103.60, 414.40, 500.00, 85.60,  'paid'),
('TXN-20250526-002', 'PT-0003', 2, 4, 204.00, 20.00,  40.80, 163.20, 200.00, 36.80,  'paid'),
('TXN-20250526-003', 'PT-0002', 3, 4, 175.00,  0.00,   0.00, 175.00, 200.00, 25.00,  'paid');
GO

-- ── TRANSACTION ITEMS ──────────────────────────────────────
INSERT INTO TransactionItems (transaction_id, item_code, description, unit_price, quantity, line_total, is_service) VALUES
('TXN-20250526-001', 'SVC-001', 'Consultation Fee',    150.00, 1, 150.00, 1),
('TXN-20250526-001', 'MED-003', 'Amlodipine 5mg',        8.50,30, 255.00, 0),
('TXN-20250526-001', 'MED-010', 'Losartan 50mg',         11.00,10, 110.00, 0),
('TXN-20250526-002', 'SVC-001', 'Consultation Fee',    150.00, 1, 150.00, 1),
('TXN-20250526-002', 'MED-009', 'Ibuprofen 400mg',       6.00, 9,  54.00, 0),
('TXN-20250526-003', 'SVC-001', 'Consultation Fee',    150.00, 1, 150.00, 1),
('TXN-20250526-003', 'MED-001', 'Paracetamol 500mg',     5.00, 5,  25.00, 0);
GO

PRINT 'Seed data inserted successfully.';
GO
