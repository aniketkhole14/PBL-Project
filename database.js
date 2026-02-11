const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('./fintrack.db');

db.serialize(() => {
    // Settings table for budget
    db.run(`CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

    // Expenses table
    db.run(`CREATE TABLE IF NOT EXISTS expenses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    amount REAL,
    category TEXT,
    date TEXT,
    note TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

    console.log("Database initialized.");
});

module.exports = db;
