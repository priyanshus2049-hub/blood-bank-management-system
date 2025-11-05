-- SQL Schema for Bloodbridge Management System
-- This schema is based on the mock data provided in the bloodbridge.html file.

-- Enable foreign key support
PRAGMA foreign_keys = ON;

-- Table for storing Delhi regions/areas
CREATE TABLE areas (
    area_id INTEGER PRIMARY KEY AUTOINCREMENT,
    area_name VARCHAR(100) NOT NULL UNIQUE
);

-- Table for Blood Banks (with login)
CREATE TABLE blood_banks (
    bank_id INTEGER PRIMARY KEY AUTOINCREMENT,
    name VARCHAR(255) NOT NULL,
    username VARCHAR(50) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL, -- In a real app, store a hashed password, not 'password123'
    area_id INTEGER NOT NULL,
    address VARCHAR(255),
    contact VARCHAR(50),
    FOREIGN KEY (area_id) REFERENCES areas (area_id)
);

-- Table for Hospitals (with login)
CREATE TABLE hospitals (
    hospital_id VARCHAR(10) PRIMARY KEY, -- Using 'H001' style ID
    name VARCHAR(255) NOT NULL,
    username VARCHAR(50) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL -- Store hashed passwords
);

-- Table for Donors, linked to a specific blood bank
CREATE TABLE donors (
    donor_id VARCHAR(10) PRIMARY KEY, -- Using 'D001' style ID
    name VARCHAR(255) NOT NULL,
    age INTEGER,
    blood_group VARCHAR(5) NOT NULL,
    contact VARCHAR(50),
    address VARCHAR(255),
    last_donation DATE,
    bank_id INTEGER NOT NULL,
    FOREIGN KEY (bank_id) REFERENCES blood_banks (bank_id)
);

-- Table for Blood Stock, linked to each blood bank
-- This is a one-to-many relationship (one bank has many blood types in stock)
CREATE TABLE blood_stock (
    stock_id INTEGER PRIMARY KEY AUTOINCREMENT,
    bank_id INTEGER NOT NULL,
    blood_group VARCHAR(5) NOT NULL,
    amount INTEGER NOT NULL DEFAULT 0,
    recommended_range VARCHAR(20), -- e.g., '40-50'
    FOREIGN KEY (bank_id) REFERENCES blood_banks (bank_id),
    UNIQUE(bank_id, blood_group) -- A bank can only have one entry per blood group
);

-- Table for Transactions (in/out)
CREATE TABLE transactions (
    transaction_id INTEGER PRIMARY KEY AUTOINCREMENT,
    bank_id INTEGER NOT NULL,
    transaction_date DATE NOT NULL,
    transaction_time TIME NOT NULL,
    blood_group VARCHAR(5) NOT NULL,
    amount INTEGER NOT NULL, -- Positive for IN, Negative for OUT
    source VARCHAR(255), -- e.g., 'Hospital Request', 'Blood Camp', 'Req ID: R001'
    FOREIGN KEY (bank_id) REFERENCES blood_banks (bank_id)
);

-- Table for Blood Requests from Hospitals
CREATE TABLE blood_requests (
    request_id VARCHAR(10) PRIMARY KEY, -- Using 'R001' style ID
    hospital_id VARCHAR(10) NOT NULL,
    bank_id INTEGER NOT NULL,
    blood_group VARCHAR(5) NOT NULL,
    quantity INTEGER NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'Pending', -- 'Pending', 'Approved', 'Rejected'
    request_date DATE NOT NULL,
    FOREIGN KEY (hospital_id) REFERENCES hospitals (hospital_id),
    FOREIGN KEY (bank_id) REFERENCES blood_banks (bank_id)
);

-- Table for the public Notice Board
CREATE TABLE notices (
    notice_id INTEGER PRIMARY KEY AUTOINCREMENT,
    title VARCHAR(255) NOT NULL,
    body TEXT,
    post_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- --- POPULATE DATA ---

-- Insert Areas
INSERT INTO areas (area_name) VALUES
('South Delhi'),
('North Delhi'),
('East Delhi'),
('West Delhi'),
('Central Delhi'),
('New Delhi');

-- Insert Blood Banks
-- Note: Storing plain text passwords is bad practice. This is just for the demo.
INSERT INTO blood_banks (bank_id, name, username, password_hash, area_id, address, contact) VALUES
(1, 'AIIMS Blood Bank', 'aiimsbb', 'password123', (SELECT area_id FROM areas WHERE area_name = 'South Delhi'), 'Ansari Nagar, AIIMS Campus', '011-26588500'),
(2, 'Safdarjung Hospital Blood Bank', 'safdarjungbb', 'password123', (SELECT area_id FROM areas WHERE area_name = 'South Delhi'), 'Safdarjung Enclave', '011-26165060'),
(3, 'Indian Red Cross Society', 'redcross', 'password123', (SELECT area_id FROM areas WHERE area_name = 'New Delhi'), '1 Red Cross Rd, Parliament Street', '011-23716441'),
(4, 'Max Hospital Blood Bank, Saket', 'maxsaketbb', 'password123', (SELECT area_id FROM areas WHERE area_name = 'South Delhi'), '1, 2 Press Enclave Marg, Saket', '011-26515050'),
(5, 'Sir Ganga Ram Hospital Blood Bank', 'gangarambb', 'password123', (SELECT area_id FROM areas WHERE area_name = 'Central Delhi'), 'Rajinder Nagar, New Delhi', '011-25750000'),
(6, 'Guru Tegh Bahadur Hospital Blood Bank', 'gtbbb', 'password123', (SELECT area_id FROM areas WHERE area_name = 'East Delhi'), 'Dilshad Garden, Shahdara', '011-22586262'),
(7, 'Deen Dayal Upadhyay Hospital Blood Bank', 'ddubb', 'password123', (SELECT area_id FROM areas WHERE area_name = 'West Delhi'), 'Hari Nagar, New Delhi', '011-25494402'),
(8, 'Lok Nayak Hospital Blood Bank', 'loknayakbb', 'password123', (SELECT area_id FROM areas WHERE area_name = 'Central Delhi'), 'Jawaharlal Nehru Marg, New Delhi', '011-23236000');

-- Insert Hospitals
INSERT INTO hospitals (hospital_id, name, username, password_hash) VALUES
('H001', 'Apollo Hospital', 'apollo', 'password123'),
('H002', 'Fortis Hospital', 'fortis', 'password123'),
('H003', 'Medanta Hospital', 'medanta', 'password123');

-- Insert Donors
INSERT INTO donors (donor_id, name, age, blood_group, contact, address, last_donation, bank_id) VALUES
('D001', 'Rohan Gupta', 30, 'A+', '9810011111', 'Hauz Khas, New Delhi', '2025-09-15', 1),
('D002', 'Priya Sharma', 25, 'O+', '9810022222', 'Green Park, New Delhi', '2025-08-01', 1),
('D003', 'Amit Singh', 42, 'B-', '9810033333', 'Saket, New Delhi', '2025-10-01', 1),
('D004', 'Sneha Verma', 28, 'AB+', '9810044444', 'INA Colony, New Delhi', '2025-07-20', 2),
('D005', 'Vikram Mehra', 35, 'O-', '9810055555', 'Lajpat Nagar, New Delhi', '2025-09-05', 2),
('D006', 'Anjali Desai', 22, 'B+', '9810066666', 'Connaught Place, New Delhi', '2025-06-12', 3),
('D007', 'Manish Kumar', 38, 'O+', '9810077777', 'Karol Bagh, New Delhi', '2025-10-10', 3),
('D008', 'Karan Bedi', 29, 'A+', '9810088888', 'Mayur Vihar, New Delhi', '2025-05-25', 6),
('D009', 'Nisha Aggarwal', 31, 'B+', '9810099999', 'Preet Vihar, New Delhi', '2025-10-02', 6),
('D010', 'Deepak Ahuja', 45, 'O+', '9810101010', 'Janakpuri, New Delhi', '2025-08-18', 7);

-- Insert Blood Stock
INSERT INTO blood_stock (bank_id, blood_group, amount, recommended_range) VALUES
(1, 'A+', 45, '40-50'),
(1, 'O+', 60, '55-65'),
(1, 'B-', 10, '10-15'),
(1, 'AB+', 8, '5-10'),
(2, 'A+', 30, '30-40'),
(2, 'O-', 20, '15-25'),
(2, 'AB+', 12, '5-10'),
(3, 'B+', 50, '40-50'),
(3, 'O+', 80, '70-90'),
(3, 'A-', 15, '10-20'),
(4, 'A+', 25, '20-30'),
(4, 'B+', 30, '25-35'),
(4, 'O-', 8, '5-10'),
(5, 'A-', 10, '10-15'),
(5, 'O+', 40, '35-45'),
(5, 'AB-', 5, '3-8'),
(6, 'B+', 35, '30-40'),
(6, 'O+', 55, '50-60'),
(6, 'A+', 28, '25-35'),
(7, 'A+', 20, '15-25'),
(7, 'O+', 30, '25-35'),
(8, 'B+', 40, '30-40'),
(8, 'AB+', 10, '8-12'),
(8, 'O-', 15, '10-15');

-- Insert Transactions
INSERT INTO transactions (bank_id, transaction_date, transaction_time, blood_group, amount, source) VALUES
(1, '2025-11-04', '10:30:00', 'A+', -5, 'Hospital Request'),
(1, '2025-11-04', '14:15:00', 'O+', 10, 'Blood Camp'),
(1, '2025-11-03', '09:00:00', 'B-', -2, 'Hospital Request'),
(2, '2025-11-03', '11:00:00', 'A+', 20, 'Blood Camp'),
(2, '2025-11-02', '16:00:00', 'O-', -3, 'Hospital Request');

-- Insert Blood Requests
INSERT INTO blood_requests (request_id, hospital_id, bank_id, blood_group, quantity, status, request_date) VALUES
('R001', 'H001', 1, 'A+', 5, 'Pending', '2025-11-05'),
('R002', 'H002', 1, 'O+', 10, 'Pending', '2025-11-05'),
('R003', 'H001', 3, 'B+', 8, 'Approved', '2025-11-04'),
('R004', 'H003', 2, 'O-', 4, 'Pending', '2025-11-05'),
('R005', 'H001', 5, 'A-', 2, 'Rejected', '2025-11-03');

-- Insert Notices
INSERT INTO notices (title, body) VALUES
('Upcoming Blood Drive: South Delhi', 'Join us at Select Citywalk, Saket this Saturday (Nov 9th) from 11 AM to 5 PM.'),
('Urgent Need: O-Negative', 'We are experiencing a critical shortage of O-Negative blood across Delhi. All O- donors are urged to donate.'),
('New Donation Center: Dwarka', 'A new donation center is now open in Dwarka, Sector 10. Visit us today!'),
('Monsoon Health Advisory', 'Please ensure you are well-hydrated and healthy before donating blood during the monsoon season.');