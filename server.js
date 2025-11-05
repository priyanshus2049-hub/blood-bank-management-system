/*
* Bloodbridge Backend Server
* This server uses Node.js, Express, and SQLite to create an API
* for the Bloodbridge frontend. It uses the provided `database.sql`
* to initialize the database.
*/

const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcrypt'); // For password hashing

const app = express();
const port = 3000;

// --- Database Setup ---
// Use an in-memory database for this demo, populated by the SQL file.
// For a persistent app, change ':memory:' to a file path (e.g., 'bloodbridge.db')
const db = new sqlite3.Database(':memory:');

// --- Middleware ---
app.use(cors()); // Allow cross-origin requests (from your HTML file)
app.use(express.json()); // Parse JSON request bodies

// --- Password Hashing Setup ---
const saltRounds = 10;
// Plain text passwords from the SQL file
const plainPasswords = {
    'aiimsbb': 'password123',
    'safdarjungbb': 'password123',
    'redcross': 'password123',
    'maxsaketbb': 'password123',
    'gangarambb': 'password123',
    'gtbbb': 'password123',
    'ddubb': 'password123',
    'loknayakbb': 'password123',
    'apollo': 'password123',
    'fortis': 'password123',
    'medanta': 'password123',
};

// Function to initialize the database
async function initializeDatabase() {
    console.log("Initializing database...");
    const sqlScript = fs.readFileSync(path.join(__dirname, 'database.sql'), 'utf-8');

    return new Promise((resolve, reject) => {
        db.exec(sqlScript, async (err) => {
            if (err) {
                console.error("Error initializing database:", err.message);
                return reject(err);
            }
            console.log("Database schema and mock data loaded.");

            // --- IMPORTANT: Update plain-text passwords with hashes ---
            // The SQL file inserts plain text. We must hash them to simulate a real login.
            console.log("Hashing passwords...");
            try {
                // Hash for blood banks
                for (const [username, password] of Object.entries(plainPasswords)) {
                    if (username.endsWith('bb')) { // It's a blood bank
                        const hash = await bcrypt.hash(password, saltRounds);
                        await db.run(`UPDATE blood_banks SET password_hash = ? WHERE username = ?`, [hash, username]);
                    } else { // It's a hospital
                        const hash = await bcrypt.hash(password, saltRounds);
                        await db.run(`UPDATE hospitals SET password_hash = ? WHERE username = ?`, [hash, username]);
                    }
                }
                console.log("Passwords successfully hashed and updated in DB.");
                resolve();
            } catch (hashErr) {
                console.error("Error hashing passwords:", hashErr);
                reject(hashErr);
            }
        });
    });
}

// --- Helper Function ---
// Helper to get full bank details (info + stock)
function getBankDetails(bankId) {
    return new Promise((resolve, reject) => {
        const bankSql = `
            SELECT b.*, a.area_name 
            FROM blood_banks b 
            JOIN areas a ON b.area_id = a.area_id
            WHERE b.bank_id = ?`;
        
        const stockSql = `SELECT blood_group AS "group", amount, recommended_range AS "range" FROM blood_stock WHERE bank_id = ?`;

        db.get(bankSql, [bankId], (err, bank) => {
            if (err) return reject(err);
            if (!bank) return reject(new Error("Bank not found"));

            // Rename 'area_name' to 'area' to match frontend
            bank.area = bank.area_name;
            delete bank.area_name;
            // Remove password hash from response
            delete bank.password_hash;

            db.all(stockSql, [bankId], (err, stock) => {
                if (err) return reject(err);
                bank.stock = stock;
                resolve(bank);
            });
        });
    });
}


// --- API Endpoints ---

// --- 1. Authentication ---

app.post('/api/login/hospital', (req, res) => {
    const { username, password } = req.body;
    
    db.get('SELECT * FROM hospitals WHERE username = ?', [username], async (err, hospital) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!hospital) return res.status(401).json({ message: 'Invalid Hospital ID or password.' });

        const match = await bcrypt.compare(password, hospital.password_hash);
        if (match) {
            delete hospital.password_hash; // Don't send hash to client
            res.json({ ...hospital, type: 'hospital' });
        } else {
            res.status(401).json({ message: 'Invalid Hospital ID or password.' });
        }
    });
});

app.post('/api/login/bloodbank', (req, res) => {
    const { username, password } = req.body;
    
    db.get('SELECT * FROM blood_banks WHERE username = ?', [username], async (err, bank) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!bank) return res.status(401).json({ message: 'Invalid Blood Bank ID or password.' });

        const match = await bcrypt.compare(password, bank.password_hash);
        if (match) {
            // Login success, send full bank details
            try {
                const bankDetails = await getBankDetails(bank.bank_id);
                res.json({ ...bankDetails, type: 'bloodbank' });
            } catch (e) {
                res.status(500).json({ error: e.message });
            }
        } else {
            res.status(401).json({ message: 'Invalid Blood Bank ID or password.' });
        }
    });
});


// --- 2. Public Endpoints ---

app.get('/api/public/stats', (req, res) => {
    // Get total stock for the global chart
    const sql = `
        SELECT blood_group AS "group", SUM(amount) AS totalAmount 
        FROM blood_stock 
        GROUP BY blood_group 
        ORDER BY "group"
    `;
    db.all(sql, [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        // Format for Chart.js
        const globalStock = {};
        rows.forEach(row => {
            globalStock[row.group] = row.totalAmount;
        });
        res.json(globalStock);
    });
});

app.get('/api/public/areas', (req, res) => {
    db.all('SELECT area_name FROM areas ORDER BY area_name', [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows.map(r => r.area_name)); // Send as simple array
    });
});

app.get('/api/public/notices', (req, res) => {
    db.all('SELECT title, body FROM notices ORDER BY post_date DESC', [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

app.get('/api/public/banks-by-area', async (req, res) => {
    const { area } = req.query;
    if (!area) return res.status(400).json({ message: 'Area query parameter is required.' });

    const sql = `
        SELECT b.bank_id 
        FROM blood_banks b 
        JOIN areas a ON b.area_id = a.area_id 
        WHERE a.area_name = ?`;
    
    db.all(sql, [area], async (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        
        try {
            // For each bank ID, get its full details (including stock)
            const bankDetailsPromises = rows.map(row => getBankDetails(row.bank_id));
            const banksInArea = await Promise.all(bankDetailsPromises);
            res.json(banksInArea);
        } catch (e) {
            res.status(500).json({ error: e.message });
        }
    });
});


// --- 3. Hospital Endpoints (Simulating Auth) ---
// In a real app, these would be protected by a token (JWT)
// For this demo, we'll pass the hospitalId as a query parameter.

app.get('/api/hospital/search', (req, res) => {
    const { region, group } = req.query;

    let baseSql = `
        SELECT 
            b.bank_id, 
            b.name AS bank_name, 
            b.address, 
            s.blood_group AS "group", 
            s.amount 
        FROM blood_stock s
        JOIN blood_banks b ON s.bank_id = b.bank_id
        LEFT JOIN areas a ON b.area_id = a.area_id
    `;
    const params = [];
    const conditions = ["s.amount > 0"];

    if (region) {
        conditions.push("a.area_name = ?");
        params.push(region);
    }
    if (group) {
        conditions.push("s.blood_group = ?");
        params.push(group);
    }
    
    baseSql += " WHERE " + conditions.join(" AND ");
    
    db.all(baseSql, params, (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

app.get('/api/hospital/directory', (req, res) => {
    const { region } = req.query;
    if (!region) return res.status(400).json({ message: 'Region query parameter is required.' });

    const sql = `
        SELECT b.name, b.address, b.contact 
        FROM blood_banks b 
        JOIN areas a ON b.area_id = a.area_id 
        WHERE a.area_name = ?`;

    db.all(sql, [region], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

app.get('/api/hospital/requests', (req, res) => {
    const { hospitalId } = req.query;
    if (!hospitalId) return res.status(400).json({ message: 'hospitalId query parameter is required.' });

    const sql = `
        SELECT 
            r.request_id AS id, 
            r.hospital_id AS hospitalId,
            b.name AS bankName,
            r.bank_id AS bankId,
            r.blood_group AS "group",
            r.quantity,
            r.status,
            r.request_date AS date
        FROM blood_requests r
        JOIN blood_banks b ON r.bank_id = b.bank_id
        WHERE r.hospital_id = ?
        ORDER BY r.request_date DESC
    `;
    db.all(sql, [hospitalId], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

app.post('/api/hospital/requests', (req, res) => {
    const { hospitalId, hospitalName, bankId, group, quantity } = req.body;
    
    // Generate a new Request ID
    db.get("SELECT COUNT(*) AS count FROM blood_requests", (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        
        const newId = 'R' + String(row.count + 1).padStart(3, '0');
        const newDate = new Date().toISOString().split('T')[0];
        
        const sql = `
            INSERT INTO blood_requests (request_id, hospital_id, bank_id, blood_group, quantity, status, request_date) 
            VALUES (?, ?, ?, ?, ?, 'Pending', ?)
        `;
        
        db.run(sql, [newId, hospitalId, bankId, group, quantity, newDate], function(err) {
            if (err) return res.status(500).json({ error: err.message });
            
            // Return the new request object
            res.status(201).json({
                id: newId,
                hospitalId,
                hospitalName, // Note: hospitalName isn't in the DB, but frontend expects it
                bankId,
                group,
                quantity,
                status: 'Pending',
                date: newDate
            });
        });
    });
});

app.get('/api/hospital/donors', (req, res) => {
    const { group } = req.query;
    
    let sql = `
        SELECT d.donor_id AS id, d.age, d.blood_group AS "group", b.name AS bankName, d.contact, d.bank_id AS bankId 
        FROM donors d
        JOIN blood_banks b ON d.bank_id = b.bank_id
    `;
    const params = [];

    if (group) {
        sql += " WHERE d.blood_group = ?";
        params.push(group);
    }
    
    db.all(sql, params, (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});


// --- 4. Blood Bank Endpoints (Simulating Auth) ---
// We'll pass bankId as a query/body parameter

app.get('/api/bloodbank/dashboard', (req, res) => {
    const { bankId } = req.query;
    if (!bankId) return res.status(400).json({ message: 'bankId query parameter is required.' });

    const requestsSql = `
        SELECT 
            r.request_id AS id,
            r.hospital_id AS hospitalId,
            h.name AS hospitalName,
            r.blood_group AS "group",
            r.quantity,
            r.status
        FROM blood_requests r
        JOIN hospitals h ON r.hospital_id = h.hospital_id
        WHERE r.bank_id = ? AND r.status = 'Pending'
    `;
    const transactionsSql = `
        SELECT 
            transaction_date AS date,
            transaction_time AS time,
            blood_group AS "group",
            amount,
            source
        FROM transactions
        WHERE bank_id = ?
        ORDER BY transaction_date DESC, transaction_time DESC
        LIMIT 20
    `;
    
    Promise.all([
        new Promise((resolve, reject) => db.all(requestsSql, [bankId], (err, rows) => err ? reject(err) : resolve(rows))),
        new Promise((resolve, reject) => db.all(transactionsSql, [bankId], (err, rows) => err ? reject(err) : resolve(rows)))
    ]).then(([requests, transactions]) => {
        res.json({ requests, transactions });
    }).catch(err => {
        res.status(500).json({ error: err.message });
    });
});

app.post('/api/bloodbank/transaction', (req, res) => {
    const { bankId, group, amount, source } = req.body;
    
    db.serialize(() => {
        db.run('BEGIN TRANSACTION');

        // 1. Update stock
        const stockSql = `
            UPDATE blood_stock 
            SET amount = amount + ? 
            WHERE bank_id = ? AND blood_group = ?
        `;
        db.run(stockSql, [amount, bankId, group], function(err) {
            if (err) {
                db.run('ROLLBACK');
                return res.status(500).json({ error: err.message });
            }
        });

        // 2. Log transaction
        const transSql = `
            INSERT INTO transactions (bank_id, transaction_date, transaction_time, blood_group, amount, source)
            VALUES (?, ?, ?, ?, ?, ?)
        `;
        const date = new Date().toISOString().split('T')[0];
        const time = new Date().toLocaleTimeString('en-US', { hour12: false });
        
        db.run(transSql, [bankId, date, time, group, amount, source], function(err) {
            if (err) {
                db.run('ROLLBACK');
                return res.status(500).json({ error: err.message });
            }
        });

        db.run('COMMIT', async (err) => {
            if (err) return res.status(500).json({ error: err.message });
            
            // Send back the updated bank info
            try {
                const bankDetails = await getBankDetails(bankId);
                res.json({ message: 'Transaction logged', bank: bankDetails });
            } catch (e) {
                res.status(500).json({ error: e.message });
            }
        });
    });
});

app.post('/api/bloodbank/donor', (req, res) => {
    const { bankId, name, age, group, contact, address } = req.body;
    
    db.get("SELECT COUNT(*) AS count FROM donors", (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        
        const newId = 'D' + String(row.count + 1).padStart(3, '0');
        const lastDonation = new Date().toISOString().split('T')[0];
        
        const sql = `
            INSERT INTO donors (donor_id, name, age, blood_group, contact, address, last_donation, bank_id)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `;
        
        db.run(sql, [newId, name, age, group, contact, address, lastDonation, bankId], function(err) {
            if (err) return res.status(500).json({ error: err.message });
            
            // Also log this new donation as a transaction
            const source = `New Donor: ${name}`;
            db.run('BEGIN TRANSACTION');
            
            db.run(`UPDATE blood_stock SET amount = amount + 1 WHERE bank_id = ? AND blood_group = ?`, [bankId, group]);
            
            const transSql = `INSERT INTO transactions (bank_id, transaction_date, transaction_time, blood_group, amount, source) VALUES (?, ?, ?, ?, 1, ?)`;
            const date = new Date().toISOString().split('T')[0];
            const time = new Date().toLocaleTimeString('en-US', { hour12: false });
            db.run(transSql, [bankId, date, time, group, source]);
            
            db.run('COMMIT', async (err) => {
                if (err) return res.status(500).json({ error: err.message });
                try {
                    const bankDetails = await getBankDetails(bankId);
                    res.status(201).json({ message: 'Donor registered', bank: bankDetails });
                } catch (e) {
                    res.status(500).json({ error: e.message });
                }
            });
        });
    });
});

app.get('/api/bloodbank/donors', (req, res) => {
    const { bankId } = req.query;
    if (!bankId) return res.status(400).json({ message: 'bankId query parameter is required.' });

    const sql = `
        SELECT 
            donor_id AS id, 
            name, 
            age, 
            blood_group AS "group", 
            contact, 
            address, 
            last_donation AS lastDonation 
        FROM donors 
        WHERE bank_id = ?`;
    
    db.all(sql, [bankId], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

app.post('/api/bloodbank/request/approve', (req, res) => {
    const { requestId, bankId } = req.body;
    
    // 1. Get request details
    db.get('SELECT * FROM blood_requests WHERE request_id = ? AND bank_id = ?', [requestId, bankId], (err, request) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!request) return res.status(404).json({ message: 'Request not found.' });

        const { blood_group, quantity } = request;
        
        db.serialize(() => {
            db.run('BEGIN TRANSACTION');
            
            // 2. Check stock
            db.get('SELECT amount FROM blood_stock WHERE bank_id = ? AND blood_group = ?', [bankId, blood_group], (err, stock) => {
                if (err) {
                    db.run('ROLLBACK');
                    return res.status(500).json({ error: err.message });
                }
                if (!stock || stock.amount < quantity) {
                    db.run('ROLLBACK');
                    return res.status(400).json({ message: `Not enough stock. Only ${stock ? stock.amount : 0} units available.` });
                }

                // 3. Update stock
                db.run('UPDATE blood_stock SET amount = amount - ? WHERE bank_id = ? AND blood_group = ?', [quantity, bankId, blood_group]);

                // 4. Update request status
                db.run(`UPDATE blood_requests SET status = 'Approved' WHERE request_id = ?`, [requestId]);
                
                // 5. Log transaction
                const source = `Req ID: ${requestId}`;
                const date = new Date().toISOString().split('T')[0];
                const time = new Date().toLocaleTimeString('en-US', { hour12: false });
                db.run(`INSERT INTO transactions (bank_id, transaction_date, transaction_time, blood_group, amount, source) VALUES (?, ?, ?, ?, ?, ?)`, [bankId, date, time, blood_group, -quantity, source]);

                db.run('COMMIT', async (err) => {
                    if (err) return res.status(500).json({ error: err.message });
                    try {
                        const bankDetails = await getBankDetails(bankId);
                        res.json({ message: 'Request approved', bank: bankDetails });
                    } catch (e) {
                        res.status(500).json({ error: e.message });
                    }
                });
            });
        });
    });
});

app.post('/api/bloodbank/request/reject', (req, res) => {
    const { requestId, bankId } = req.body;
    
    const sql = `UPDATE blood_requests SET status = 'Rejected' WHERE request_id = ? AND bank_id = ?`;
    
    db.run(sql, [requestId, bankId], async function(err) {
        if (err) return res.status(500).json({ error: err.message });
        
        try {
            const bankDetails = await getBankDetails(bankId);
            res.json({ message: 'Request rejected', bank: bankDetails });
        } catch (e) {
            res.status(500).json({ error: e.message });
        }
    });
});


// --- Start Server ---
(async () => {
    try {
        await initializeDatabase();
        app.listen(port, () => {
            console.log(`Bloodbridge server running at http://localhost:${port}`);
        });
    } catch (err) {
        console.error("Failed to start server:", err);
        process.exit(1);
    }
})();