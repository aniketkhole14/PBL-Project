/**
 * FINTRACK Application Logic - Full Stack Version
 */

// --- Constants & Config ---
const CONFIG = {
    DEFAULT_BUDGET: 25000,
    COLORS: {
        DANGER: '#EF4444',
        WARNING: '#F59E0B',
        PRIMARY: '#6366F1'
    },
    API_URL: 'http://localhost:3000/api'
};

// --- State Management ---
const AppState = {
    currentDate: new Date(), // Tracks the currently viewed month
    budget: CONFIG.DEFAULT_BUDGET,
    expenses: [],
    editingId: null, // Tracks if we are editing an existing expense
    categories: {
        'Food': { color: '#6366F1', icon: 'ph-hamburger' },
        'Transport': { color: '#8B5CF6', icon: 'ph-train' },
        'Housing': { color: '#EC4899', icon: 'ph-house' },
        'Utilities': { color: '#F59E0B', icon: 'ph-lightning' },
        'Health': { color: '#10B981', icon: 'ph-heart-beat' },
        'Entertainment': { color: '#06B6D4', icon: 'ph-film-strip' },
        'Shopping': { color: '#F472B6', icon: 'ph-shopping-bag' },
        'Other': { color: '#9CA3AF', icon: 'ph-dots-three-circle' }
    },
    chartInstance: null
};

// --- DOM Cache ---
let D = {};

// --- Core Initialization ---
function init() {
    console.log("App Initializing...");

    // 1. Capture DOM Elements
    D = {
        // Nav
        prevBtn: document.getElementById('prev-month'),
        nextBtn: document.getElementById('next-month'),
        monthDisplay: document.getElementById('current-month-display'),

        // Budget Display
        lblTotal: document.getElementById('budget-total'),
        lblSpent: document.getElementById('budget-spent'),
        lblRemaining: document.getElementById('budget-remaining'),
        progressBar: document.getElementById('budget-progress-bar'),
        btnEditBudget: document.getElementById('edit-budget-btn'),

        // Charts
        canvasChart: document.getElementById('categoryChart'),

        // Expenses List
        listContainer: document.getElementById('expense-list-container'),
        btnAddExpense: document.getElementById('add-expense-btn'),
        btnViewHistory: document.getElementById('view-history-btn'),

        // Modals
        modalExpense: document.getElementById('expense-modal'),
        modalBudget: document.getElementById('budget-modal'),
        modalHistory: document.getElementById('history-modal'),

        // Modal Content
        historyListContainer: document.getElementById('history-list-container'),

        // Forms & Inputs
        formExpense: document.getElementById('expense-form'),
        inputAmount: document.getElementById('amount'),
        inputCategory: document.getElementById('category'),
        inputDate: document.getElementById('date'),
        inputNote: document.getElementById('note'),
        btnSaveExpense: document.querySelector('#expense-form button[type="submit"]'),

        formBudget: document.getElementById('budget-form'),
        inputBudget: document.getElementById('budget-input'),

        // Close Buttons
        btnCloseExpense: document.getElementById('close-modal'),
        btnCloseBudget: document.getElementById('close-budget-modal'),
        btnCloseHistory: document.getElementById('close-history-modal')
    };

    // 2. Load Data from API
    fetchInitialData();

    // 3. Setup Interactions
    setupEventListeners();

    console.log("App Initialized. Waiting for data...");
}

// --- API Layer ---
const API = {
    async getBudget() {
        const res = await fetch(`${CONFIG.API_URL}/budget`);
        return res.json();
    },
    async setBudget(amount) {
        const res = await fetch(`${CONFIG.API_URL}/budget`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ amount })
        });
        return res.json();
    },
    async getExpenses() {
        const res = await fetch(`${CONFIG.API_URL}/expenses`);
        return res.json();
    },
    async addExpense(expense) {
        const res = await fetch(`${CONFIG.API_URL}/expenses`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(expense)
        });
        return res.json();
    },
    async updateExpense(id, expense) {
        const res = await fetch(`${CONFIG.API_URL}/expenses/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(expense)
        });
        return res.json();
    },
    async deleteExpense(id) {
        const res = await fetch(`${CONFIG.API_URL}/expenses/${id}`, {
            method: 'DELETE'
        });
        return res.json();
    }
};

async function fetchInitialData() {
    try {
        const [budgetData, expensesData] = await Promise.all([
            API.getBudget(),
            API.getExpenses()
        ]);

        if (budgetData && budgetData.budget !== undefined) {
            AppState.budget = budgetData.budget;
        }

        if (Array.isArray(expensesData)) {
            AppState.expenses = expensesData;
        }

        render();
    } catch (err) {
        console.error("Failed to fetch initial data:", err);
        // Optionally show user error
        if (D.listContainer) D.listContainer.innerHTML = '<div class="empty-state"><p style="color:red">Error connecting to server. Is it running?</p></div>';
    }
}


// --- Logic & Rendering ---

function render() {
    renderHeader();
    renderBudget();
    renderList();
    renderChart();
}

function renderHeader() {
    if (D.monthDisplay) {
        D.monthDisplay.textContent = AppState.currentDate.toLocaleDateString('en-US', {
            month: 'long',
            year: 'numeric'
        });
    }
}

function renderBudget() {
    const expenses = getMonthExpenses();
    const totalSpent = expenses.reduce((sum, e) => sum + e.amount, 0);
    const remaining = AppState.budget - totalSpent;
    const pct = Math.min((totalSpent / AppState.budget) * 100, 100);

    if (D.lblTotal) D.lblTotal.textContent = formatCurrency(AppState.budget);
    if (D.lblSpent) D.lblSpent.textContent = formatCurrency(totalSpent);
    if (D.lblRemaining) {
        D.lblRemaining.textContent = formatMoneyRaw(remaining);
        if (remaining < 0) D.lblRemaining.style.color = CONFIG.COLORS.DANGER;
        else if (pct > 90) D.lblRemaining.style.color = CONFIG.COLORS.WARNING;
        else D.lblRemaining.style.color = '';
    }

    if (D.progressBar) {
        D.progressBar.style.width = `${pct}%`;
        if (remaining < 0) D.progressBar.style.backgroundColor = CONFIG.COLORS.DANGER;
        else if (pct > 90) D.progressBar.style.backgroundColor = CONFIG.COLORS.WARNING;
        else D.progressBar.style.backgroundColor = '';
    }
}

function renderList() {
    if (!D.listContainer) return;
    D.listContainer.innerHTML = '';

    const expenses = getMonthExpenses();

    if (expenses.length === 0) {
        D.listContainer.innerHTML = `
            <div class="empty-state">
                <i class="ph ph-receipt"></i>
                <p>No expenses logged for this month.</p>
            </div>`;
        return;
    }

    // Group by Date for Daily View
    const groups = groupByDate(expenses);

    Object.keys(groups).forEach(dateStr => {
        // Render Date Header
        const header = document.createElement('div');
        header.className = 'date-header';
        header.textContent = formatDateFriendly(dateStr);
        D.listContainer.appendChild(header);

        // Render Items for that date
        groups[dateStr].forEach(expense => {
            D.listContainer.appendChild(createExpenseItem(expense));
        });
    });
}

function renderChart() {
    if (!D.canvasChart) return;

    if (AppState.chartInstance) {
        AppState.chartInstance.destroy();
        AppState.chartInstance = null;
    }

    const expenses = getMonthExpenses();
    if (expenses.length === 0) return;

    const totals = {};
    expenses.forEach(e => {
        totals[e.category] = (totals[e.category] || 0) + e.amount;
    });

    const labels = Object.keys(totals);
    const data = Object.values(totals);
    const bgColors = labels.map(l => (AppState.categories[l] || AppState.categories['Other']).color);

    const ctx = D.canvasChart.getContext('2d');
    AppState.chartInstance = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: labels,
            datasets: [{
                data: data,
                backgroundColor: bgColors,
                borderWidth: 0,
                hoverOffset: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { position: 'right', labels: { usePointStyle: true, boxWidth: 8 } }
            },
            cutout: '75%'
        }
    });
}

// --- History View ---
function renderHistory() {
    if (!D.historyListContainer) return;
    D.historyListContainer.innerHTML = '';

    // Already sorted by fetch, but ensuring
    const allExpenses = [...AppState.expenses].sort((a, b) => new Date(b.date) - new Date(a.date));

    if (allExpenses.length === 0) {
        D.historyListContainer.innerHTML = `<div class="empty-state"><p>No transaction history found.</p></div>`;
        return;
    }

    // Group by Month Year
    const groups = {};
    allExpenses.forEach(e => {
        const d = new Date(e.date);
        const key = d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
        if (!groups[key]) groups[key] = [];
        groups[key].push(e);
    });

    Object.keys(groups).forEach(monthKey => {
        const header = document.createElement('div');
        header.className = 'history-month-header';
        header.textContent = monthKey;
        D.historyListContainer.appendChild(header);

        groups[monthKey].forEach(expense => {
            D.historyListContainer.appendChild(createExpenseItem(expense));
        });
    });
}


// --- Actions & Helpers ---

function getMonthExpenses() {
    const y = AppState.currentDate.getFullYear();
    const m = AppState.currentDate.getMonth();
    return AppState.expenses.filter(e => {
        const d = new Date(e.date);
        return d.getFullYear() === y && d.getMonth() === m;
    }).sort((a, b) => new Date(b.date) - new Date(a.date));
}

function groupByDate(list) {
    const groups = {};
    list.forEach(e => {
        if (!groups[e.date]) groups[e.date] = [];
        groups[e.date].push(e);
    });
    return groups;
}

function createExpenseItem(expense) {
    const catInfo = AppState.categories[expense.category] || AppState.categories['Other'];
    const card = document.createElement('div');
    card.className = 'expense-item';
    card.innerHTML = `
        <div class="icon-wrapper" style="background-color: ${catInfo.color}15; color: ${catInfo.color}">
            <i class="ph ${catInfo.icon}"></i>
        </div>
        <div class="details">
            <span class="category-name">${expense.category}</span>
            <span class="date-meta">${expense.note || ''}</span>
        </div>
        <div class="amount-display" style="margin-right: 12px;">- ${formatCurrency(expense.amount)}</div>
        <div style="display: flex; gap: 4px;">
            <button class="icon-btn btn-icon-secondary" onclick="editExpense(${expense.id})" title="Edit">
                <i class="ph ph-pencil-simple"></i>
            </button>
            <button class="icon-btn" style="color: ${CONFIG.COLORS.DANGER}; opacity: 0.6;" onclick="deleteExpense(${expense.id})" title="Delete">
                <i class="ph ph-trash"></i>
            </button>
        </div>
    `;
    return card;
}

async function handleSaveExpense(e) {
    e.preventDefault();
    if (!D.inputAmount || !D.inputCategory || !D.inputDate) return;

    const amt = parseFloat(D.inputAmount.value);
    if (!amt || isNaN(amt)) return;

    const expenseData = {
        amount: amt,
        category: D.inputCategory.value,
        date: D.inputDate.value,
        note: D.inputNote.value || ''
    };

    try {
        if (AppState.editingId) {
            // Update existing in DB
            await API.updateExpense(AppState.editingId, expenseData);

            // Update local state
            const idx = AppState.expenses.findIndex(e => e.id === AppState.editingId);
            if (idx !== -1) {
                AppState.expenses[idx] = { ...AppState.expenses[idx], ...expenseData };
            }
        } else {
            // Create new in DB
            const newExp = await API.addExpense(expenseData);
            AppState.expenses.push(newExp);
        }

        closeExpenseModal();
        render(); // Re-render UI

        if (!D.modalHistory.classList.contains('hidden')) {
            renderHistory();
        }
    } catch (err) {
        console.error("Error saving expense:", err);
        alert("Failed to save expense. Please try again.");
    }
}

async function handleUpdateBudget(e) {
    e.preventDefault();
    if (!D.inputBudget) return;

    const val = parseFloat(D.inputBudget.value);
    if (val && !isNaN(val)) {
        try {
            await API.setBudget(val);
            AppState.budget = val;
            closeBudgetModal();
            render();
        } catch (err) {
            console.error(err);
            alert("Failed to update budget.");
        }
    }
}

// Global Actions
window.deleteExpense = async function (id) {
    if (confirm("Remove this expense?")) {
        try {
            await API.deleteExpense(id);
            AppState.expenses = AppState.expenses.filter(e => e.id !== id);
            render();
            if (!D.modalHistory.classList.contains('hidden')) renderHistory();
        } catch (err) {
            console.error(err);
            alert("Failed to delete expense.");
        }
    }
};

window.editExpense = function (id) {
    const expense = AppState.expenses.find(e => e.id === id);
    if (expense) {
        openExpenseModal(expense);
    }
};

function changeMonth(dir) {
    AppState.currentDate.setMonth(AppState.currentDate.getMonth() + dir);
    render();
}

// Modals
function openExpenseModal(expenseToEdit = null) {
    if (D.modalExpense) {
        D.modalExpense.classList.remove('hidden');

        if (expenseToEdit) {
            // Edit Mode
            AppState.editingId = expenseToEdit.id;
            D.inputAmount.value = expenseToEdit.amount;
            D.inputCategory.value = expenseToEdit.category;
            D.inputDate.value = expenseToEdit.date;
            D.inputNote.value = expenseToEdit.note;
            if (D.btnSaveExpense) D.btnSaveExpense.textContent = "Update Expense";
            D.modalExpense.querySelector('h3').textContent = "Edit Expense";
        } else {
            // Add Mode
            AppState.editingId = null;
            D.formExpense.reset();
            D.inputDate.value = new Date().toISOString().split('T')[0];
            if (D.btnSaveExpense) D.btnSaveExpense.textContent = "Save Expense";
            D.modalExpense.querySelector('h3').textContent = "Add Expense";
        }

        if (D.inputAmount) setTimeout(() => D.inputAmount.focus(), 50);
    }
}

function closeExpenseModal() {
    if (D.modalExpense) D.modalExpense.classList.add('hidden');
    AppState.editingId = null;
}

function openBudgetModal() {
    if (D.modalBudget) {
        D.modalBudget.classList.remove('hidden');
        if (D.inputBudget) {
            D.inputBudget.value = AppState.budget;
            D.inputBudget.select();
        }
    }
}
function closeBudgetModal() {
    if (D.modalBudget) D.modalBudget.classList.add('hidden');
}

function openHistoryModal() {
    if (D.modalHistory) {
        D.modalHistory.classList.remove('hidden');
        renderHistory();
    }
}
function closeHistoryModal() {
    if (D.modalHistory) D.modalHistory.classList.add('hidden');
}


// --- Formatting ---
const fmtCurrency = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
function formatCurrency(n) { return fmtCurrency.format(n); }
function formatMoneyRaw(n) { return n.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 }); }
function formatDateFriendly(dateStr) {
    const d = new Date(dateStr);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    if (d.toDateString() === today.toDateString()) return "Today";
    if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
    return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}


// --- Event Wiring ---
function setupEventListeners() {
    if (D.prevBtn) D.prevBtn.addEventListener('click', () => changeMonth(-1));
    if (D.nextBtn) D.nextBtn.addEventListener('click', () => changeMonth(1));

    if (D.btnAddExpense) D.btnAddExpense.addEventListener('click', () => openExpenseModal());
    if (D.btnCloseExpense) D.btnCloseExpense.addEventListener('click', closeExpenseModal);
    if (D.modalExpense) D.modalExpense.addEventListener('click', e => { if (e.target === D.modalExpense) closeExpenseModal(); });

    if (D.btnEditBudget) D.btnEditBudget.addEventListener('click', openBudgetModal);
    if (D.btnCloseBudget) D.btnCloseBudget.addEventListener('click', closeBudgetModal);
    if (D.modalBudget) D.modalBudget.addEventListener('click', e => { if (e.target === D.modalBudget) closeBudgetModal(); });

    if (D.btnViewHistory) D.btnViewHistory.addEventListener('click', openHistoryModal);
    if (D.btnCloseHistory) D.btnCloseHistory.addEventListener('click', closeHistoryModal);
    if (D.modalHistory) D.modalHistory.addEventListener('click', e => { if (e.target === D.modalHistory) closeHistoryModal(); });

    if (D.formExpense) D.formExpense.addEventListener('submit', handleSaveExpense);
    if (D.formBudget) D.formBudget.addEventListener('submit', handleUpdateBudget);
}


// --- Bootstrap ---
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}
