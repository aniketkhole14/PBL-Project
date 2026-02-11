const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const db = require('./database');
const path = require('path');

const app = express();
const PORT = 3000;

app.use(cors());
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, '.')));

// --- API Endpoints ---

// GET Budget
app.get('/api/budget', (req, res) => {
    db.get("SELECT value FROM settings WHERE key = 'budget'", (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ budget: row ? parseFloat(row.value) : 25000 });
    });
});

// SET Budget
app.post('/api/budget', (req, res) => {
    const { amount } = req.body;
    db.run("INSERT OR REPLACE INTO settings (key, value) VALUES ('budget', ?)", [amount], function (err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true, budget: amount });
    });
});

// GET Expenses
app.get('/api/expenses', (req, res) => {
    db.all("SELECT * FROM expenses ORDER BY date DESC, id DESC", (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

// ADD Expense
app.post('/api/expenses', (req, res) => {
    const { amount, category, date, note } = req.body;
    db.run("INSERT INTO expenses (amount, category, date, note) VALUES (?, ?, ?, ?)", [amount, category, date, note], function (err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ id: this.lastID, amount, category, date, note });
    });
});

// UPDATE Expense
app.put('/api/expenses/:id', (req, res) => {
    const { amount, category, date, note } = req.body;
    db.run("UPDATE expenses SET amount = ?, category = ?, date = ?, note = ? WHERE id = ?", [amount, category, date, note, req.params.id], function (err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true });
    });
});

// DELETE Expense
app.delete('/api/expenses/:id', (req, res) => {
    db.run("DELETE FROM expenses WHERE id = ?", req.params.id, function (err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true });
    });
});

app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
});
