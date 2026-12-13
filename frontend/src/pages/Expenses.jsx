import { useState, useMemo } from 'react';
import { Routes, Route, Link, useNavigate, useParams } from 'react-router-dom';
import api from '../services/api';

const CATEGORIES = [
  'Food',
  'Transport',
  'Rent',
  'Shopping',
  'Bills',
  'Entertainment',
  'Education',
  'Others',
];

const PAYMENT_METHODS = ['M-Pesa', 'Bank Transfer', 'Cash', 'Card', 'Airtel Money'];
const PAGE_SIZE = 8;

// Smart parser for outgoing Safaricom M-Pesa SMS messages
function parseMpesaExpenseSms(smsText) {
  const result = {};

  // Match Ksh450.00 or KES 1,200
  const amountMatch = smsText.match(/(?:Ksh|KES)\.?\s*([\d,]+(?:\.\d{1,2})?)/i);
  if (amountMatch) {
    result.amount = amountMatch[1].replace(/,/g, '');
  }

  // Match merchant/recipient after "paid to " or "sent to "
  const merchantMatch = smsText.match(
    /(?:paid to|sent to|bought from)\s+(.+?)(?:\s+on\s+|\s+for\s+|\s+\d{10}|\.)/i
  );
  if (merchantMatch) {
    const merchant = merchantMatch[1].trim();
    result.description = merchant;

    // Auto-guess Kenyan category based on merchant name
    const m = merchant.toLowerCase();
    if (/(naivas|carrefour|quickmart|java|kfc|artcaffe|chicken|restaurant|cafe|food|hotel)/i.test(m)) {
      result.expense_type = 'Food';
    } else if (/(uber|bolt|little|total|rubis|shell|ola|petrol|matatu|sgr|kenya airways)/i.test(m)) {
      result.expense_type = 'Transport';
    } else if (/(kplc|kenya power|safaricom|zuku|faiba|water|nairobi water|dstv|gotv)/i.test(m)) {
      result.expense_type = 'Bills';
    } else if (/(rent|apartments|properties|housing)/i.test(m)) {
      result.expense_type = 'Rent';
    } else if (/(university|college|school|tuition|books|textbook)/i.test(m)) {
      result.expense_type = 'Education';
    } else if (/(cinema|imax|netflix|showmax|spotify|club|lounge)/i.test(m)) {
      result.expense_type = 'Entertainment';
    } else if (/(jumia|kilimall|lc waikiki|bata|miniso|shop|mart)/i.test(m)) {
      result.expense_type = 'Shopping';
    }
  }

  // Match date like 13/12/26 or 13/12/2026
  const dateMatch = smsText.match(/\bon\s+(\d{1,2})\/(\d{1,2})\/(\d{2,4})\b/i);
  if (dateMatch) {
    const day = dateMatch[1].padStart(2, '0');
    const month = dateMatch[2].padStart(2, '0');
    const rawYear = dateMatch[3];
    const year = rawYear.length === 2 ? `20${rawYear}` : rawYear;
    result.date_spent = `${year}-${month}-${day}`;
  }

  result.payment_mode = 'M-Pesa';
  return result;
}

function getCategoryBadgeStyle(category = 'Others') {
  const styles = {
    Food: { backgroundColor: '#ffedd5', color: '#c2410c' },
    Transport: { backgroundColor: '#dbeafe', color: '#1d4ed8' },
    Rent: { backgroundColor: '#ede9fe', color: '#6d28d9' },
    Shopping: { backgroundColor: '#fce7f3', color: '#be185d' },
    Bills: { backgroundColor: '#fef3c7', color: '#b45309' },
    Entertainment: { backgroundColor: '#e0e7ff', color: '#4338ca' },
    Education: { backgroundColor: '#ccfbf1', color: '#0f766e' },
    Others: { backgroundColor: '#f1f5f9', color: '#334155' },
  };
  return styles[category] || styles.Others;
}

function getPaymentBadge(mode = 'M-Pesa') {
  const m = mode.toLowerCase();
  if (m.includes('bank')) {
    return { icon: '🏛️', style: { backgroundColor: '#e0e7ff', color: '#1e40af' } };
  }
  if (m.includes('cash')) {
    return { icon: '💵', style: { backgroundColor: '#dcfce7', color: '#15803d' } };
  }
  if (m.includes('card')) {
    return { icon: '💳', style: { backgroundColor: '#fef3c7', color: '#b45309' } };
  }
  return { icon: '📱', style: { backgroundColor: '#d1fae5', color: '#065f46' } };
}

function formatDisplayDate(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function ExpenseList({ items, onDelete, onRefresh }) {
  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState('all'); // 'all' | 'month' | '30days'
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [paymentFilter, setPaymentFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [refreshing, setRefreshing] = useState(false);

  const safeItems = Array.isArray(items) ? items : [];

  const now = new Date();
  const currentMonthPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  const thisMonthExpenses = safeItems
    .filter((e) => (e.date_spent || '').startsWith(currentMonthPrefix))
    .reduce((sum, e) => sum + Number(e.amount || 0), 0);

  const totalAllExpenses = safeItems.reduce((sum, e) => sum + Number(e.amount || 0), 0);

  // Find highest spending category
  const categoryTotals = safeItems.reduce((acc, item) => {
    const cat = item.expense_type || 'Others';
    acc[cat] = (acc[cat] || 0) + Number(item.amount || 0);
    return acc;
  }, {});
  const sortedCategories = Object.entries(categoryTotals).sort((a, b) => b[1] - a[1]);
  const topCategory = sortedCategories.length > 0 ? sortedCategories[0] : null;

  const filteredItems = useMemo(() => {
    return safeItems.filter((item) => {
      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q ||
        (item.description || '').toLowerCase().includes(q) ||
        (item.expense_type || '').toLowerCase().includes(q) ||
        (item.payment_mode || '').toLowerCase().includes(q);

      let matchesDate = true;
      if (dateFilter === 'month') {
        matchesDate = (item.date_spent || '').startsWith(currentMonthPrefix);
      } else if (dateFilter === '30days' && item.date_spent) {
        const diffDays = (now - new Date(item.date_spent)) / (1000 * 60 * 60 * 24);
        matchesDate = diffDays >= 0 && diffDays <= 30;
      }

      const matchesCategory =
        categoryFilter === 'all' || (item.expense_type || 'Others') === categoryFilter;
      const itemMode = item.payment_mode || 'M-Pesa';
      const matchesPayment = paymentFilter === 'all' || itemMode === paymentFilter;

      return matchesSearch && matchesDate && matchesCategory && matchesPayment;
    });
  }, [safeItems, search, dateFilter, categoryFilter, paymentFilter, currentMonthPrefix]);

  const totalPages = Math.max(Math.ceil(filteredItems.length / PAGE_SIZE), 1);
  const currentPage = Math.min(page, totalPages);
  const paginatedItems = filteredItems.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  const handleRefreshClick = async () => {
    if (!onRefresh) return;
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div>
      {/* Top Page Header */}
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-3">
        <div className="d-flex align-items-center gap-3">
          <div
            className="d-flex align-items-center justify-content-center rounded-circle"
            style={{ width: '56px', height: '56px', backgroundColor: '#fee2e2', fontSize: '1.6rem' }}
          >
            🧾
          </div>
          <div>
            <h1 className="fw-bold mb-0" style={{ fontSize: '2rem', color: '#0f172a' }}>
              Expenses
            </h1>
            <p className="text-muted mb-0">Track and control your spending across categories</p>
          </div>
        </div>

        <Link to="/expenses/add" className="btn btn-navy fw-semibold px-3 py-2">
          + Add Expense
        </Link>
      </div>

      {/* 3 Pastel KPI Cards */}
      <div className="row g-3 mb-4">
        <div className="col-md-4">
          <div className="kpi-card-expense p-4 h-100 d-flex align-items-center gap-3 shadow-sm">
            <div className="kpi-icon-expense">↓</div>
            <div>
              <div className="small fw-semibold text-dark opacity-75">Total Expenses</div>
              <div className="fs-3 fw-bold" style={{ color: '#dc2626' }}>
                KES {(thisMonthExpenses > 0 ? thisMonthExpenses : totalAllExpenses).toLocaleString()}
              </div>
              <div className="small text-muted">
                {thisMonthExpenses > 0 ? 'This month' : 'All recorded expenses'}
              </div>
            </div>
          </div>
        </div>

        <div className="col-md-4">
          <div
            className="p-4 h-100 d-flex align-items-center gap-3 shadow-sm"
            style={{ backgroundColor: '#fffbeb', border: '1px solid #fef3c7', borderRadius: '16px' }}
          >
            <div
              className="d-flex align-items-center justify-content-center rounded-circle fw-bold"
              style={{ width: '48px', height: '48px', backgroundColor: '#fef3c7', color: '#b45309', fontSize: '1.25rem' }}
            >
              🏷️
            </div>
            <div>
              <div className="small fw-semibold text-dark opacity-75">Highest Category</div>
              <div className="fs-3 fw-bold" style={{ color: '#b45309' }}>
                {topCategory ? topCategory[0] : 'None yet'}
              </div>
              <div className="small text-muted">
                {topCategory ? `KES ${topCategory[1].toLocaleString()} spent` : 'No expenses logged'}
              </div>
            </div>
          </div>
        </div>

        <div className="col-md-4">
          <div className="kpi-card-expense p-4 h-100 d-flex align-items-center gap-3 shadow-sm">
            <div className="kpi-icon-expense">📋</div>
            <div>
              <div className="small fw-semibold text-dark opacity-75">Total Records</div>
              <div className="fs-3 fw-bold text-dark">{safeItems.length}</div>
              <div className="small text-muted">Expense entries</div>
            </div>
          </div>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="ci-section-card p-3 mb-4 shadow-sm">
        <div className="row g-2 align-items-center">
          <div className="col-lg-4">
            <div className="input-group">
              <span className="input-group-text bg-white border-end-0 text-muted">🔍</span>
              <input
                type="text"
                className="form-control border-start-0 ps-0"
                placeholder="Search expenses..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
            </div>
          </div>

          <div className="col-sm-4 col-lg-2">
            <select
              className="form-select"
              value={dateFilter}
              onChange={(e) => {
                setDateFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="all"> All Dates</option>
              <option value="month">This Month</option>
              <option value="30days">Last 30 Days</option>
            </select>
          </div>

          <div className="col-sm-4 col-lg-2">
            <select
              className="form-select"
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="all">Category</option>
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="col-sm-4 col-lg-2">
            <select
              className="form-select"
              value={paymentFilter}
              onChange={(e) => {
                setPaymentFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="all">Payment Method</option>
              {PAYMENT_METHODS.map((pm) => (
                <option key={pm} value={pm}>
                  {pm}
                </option>
              ))}
            </select>
          </div>

          <div className="col-lg-2 d-grid">
            <button
              type="button"
              onClick={handleRefreshClick}
              disabled={refreshing}
              className="btn btn-outline-danger fw-semibold"
              style={{ borderRadius: '10px' }}
            >
              {refreshing ? 'Refreshing...' : '↻ Refresh'}
            </button>
          </div>
        </div>
      </div>

      {/* Expense Records Table Card */}
      <div className="ci-section-card shadow-sm overflow-hidden">
        <div className="p-4 pb-3 d-flex align-items-center gap-2">
          <span className="fs-5">☰</span>
          <h5 className="fw-bold mb-0">Expense Records</h5>
        </div>

        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0">
            <thead style={{ backgroundColor: '#f1f5f9' }}>
              <tr>
                <th className="text-muted small fw-bold">Date</th>
                <th className="text-muted small fw-bold">Category</th>
                <th className="text-muted small fw-bold">Description</th>
                <th className="text-muted small fw-bold">Payment Method</th>
                <th className="text-muted small fw-bold">Amount</th>
                <th className="text-muted small fw-bold text-end">Actions</th>
              </tr>
            </thead>
            <tbody>
              {paginatedItems.length === 0 ? (
                <tr>
                  <td colSpan="6" className="text-center text-muted py-5">
                    No expense records match your filters. Click <strong>+ Add Expense</strong> to log spending.
                  </td>
                </tr>
              ) : (
                paginatedItems.map((item) => {
                  const catName = item.expense_type || 'Others';
                  const catStyle = getCategoryBadgeStyle(catName);
                  const mode = item.payment_mode || 'M-Pesa';
                  const payBadge = getPaymentBadge(mode);

                  return (
                    <tr key={item.id}>
                      <td className="text-dark fw-medium">
                        <span className="text-muted me-2">📅</span>
                        {formatDisplayDate(item.date_spent)}
                      </td>
                      <td>
                        <span
                          className="badge rounded-pill px-3 py-2 fw-semibold"
                          style={catStyle}
                        >
                          {catName}
                        </span>
                      </td>
                      <td className="fw-medium text-dark">{item.description}</td>
                      <td>
                        <span
                          className="badge rounded-pill px-3 py-2 fw-semibold"
                          style={payBadge.style}
                        >
                          {payBadge.icon} {mode}
                        </span>
                      </td>
                      <td className="fw-bold text-danger">
                        KES {Number(item.amount || 0).toLocaleString()}
                      </td>
                      <td className="text-end">
                        <Link
                          to={`/expenses/edit/${item.id}`}
                          title="Edit Expense"
                          className="btn btn-sm btn-navy me-2"
                          style={{ padding: '0.35rem 0.6rem', borderRadius: '8px' }}
                        >
                        edit
                        </Link>
                        <button
                          type="button"
                          title="Delete Expense"
                          className="btn btn-sm btn-danger"
                          style={{ padding: '0.35rem 0.6rem', borderRadius: '8px' }}
                          onClick={() => {
                            if (window.confirm('Delete this expense record?')) onDelete(item.id);
                          }}
                        >
                          delete
                          </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer Pagination */}
        <div className="px-4 py-3 bg-white border-top d-flex flex-wrap justify-content-between align-items-center gap-2">
          <div className="small text-muted">
            Showing {filteredItems.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1} to{' '}
            {Math.min(currentPage * PAGE_SIZE, filteredItems.length)} of {filteredItems.length} records
          </div>

          <div className="d-flex align-items-center gap-1">
            <button
              type="button"
              className="btn btn-sm btn-light border"
              disabled={currentPage <= 1}
              onClick={() => setPage((p) => Math.max(p - 1, 1))}
            >
              Previous
            </button>
            <span
              className="btn btn-sm btn-navy fw-semibold"
              style={{ pointerEvents: 'none', padding: '0.25rem 0.65rem' }}
            >
              {currentPage}
            </span>
            <button
              type="button"
              className="btn btn-sm btn-light border"
              disabled={currentPage >= totalPages}
              onClick={() => setPage((p) => Math.min(p + 1, totalPages))}
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function ExpenseForm({ items, onSave, isEdit = false }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const existing = isEdit ? items.find((i) => i.id === Number(id)) : null;

  const [form, setForm] = useState(
    existing
      ? {
          expense_type: existing.expense_type || CATEGORIES[0],
          description: existing.description || '',
          payment_mode: existing.payment_mode || 'M-Pesa',
          amount: existing.amount || '',
          date_spent: existing.date_spent || new Date().toISOString().split('T')[0],
        }
      : {
          expense_type: CATEGORIES[0],
          description: '',
          payment_mode: 'M-Pesa',
          amount: '',
          date_spent: new Date().toISOString().split('T')[0],
        }
  );
  const [smsText, setSmsText] = useState('');
  const [smsNotice, setSmsNotice] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSmsPaste = (text) => {
    setSmsText(text);
    if (!text.trim()) {
      setSmsNotice('');
      return;
    }
    const parsed = parseMpesaExpenseSms(text);
    setForm((prev) => ({
      ...prev,
      ...parsed,
    }));
    if (parsed.amount) {
      setSmsNotice(
        `Detected KES ${Number(parsed.amount).toLocaleString()}${
          parsed.expense_type ? ` (${parsed.expense_type})` : ''
        } via M-Pesa!`
      );
    } else {
      setSmsNotice('Paste a Safaricom M-Pesa payment SMS to auto-fill.');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await onSave(form, existing?.id);
      navigate('/expenses');
    } catch (err) {
      setError(err.message || 'Failed to save expense.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ maxWidth: '580px' }} className="mx-auto">
      <Link to="/expenses" className="text-decoration-none text-muted mb-3 d-inline-block fw-medium">
        &larr; Back to Expenses
      </Link>

      <div className="ci-section-card p-4 shadow-sm">
        <h4 className="fw-bold mb-1">{isEdit ? 'Edit Expense' : 'Add New Expense'}</h4>
        <p className="text-muted small mb-3">Log spending manually or paste an M-Pesa SMS below</p>

        {/* Smart M-Pesa SMS Auto-Fill Box */}
        {!isEdit && (
          <div
            className="p-3 mb-4 rounded-3"
            style={{ backgroundColor: '#fef2f2', border: '1px dashed #f87171' }}
          >
            <label className="form-label small fw-bold text-dark mb-1">
              📱 Quick Auto-Fill from M-Pesa SMS (Optional)
            </label>
            <textarea
              rows="2"
              className="form-control form-control-sm"
              placeholder='Paste Safaricom message e.g. "SJ48K29LP1 Confirmed. Ksh450.00 paid to NAIVAS SUPERMARKET on 13/12/26..."'
              value={smsText}
              onChange={(e) => handleSmsPaste(e.target.value)}
            />
            {smsNotice && <div className="small text-danger fw-semibold mt-1">{smsNotice}</div>}
          </div>
        )}

        {error && <div className="alert alert-danger py-2 small">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="mb-3">
            <label className="form-label fw-semibold">Category</label>
            <select
              className="form-select"
              value={form.expense_type}
              onChange={(e) => setForm({ ...form, expense_type: e.target.value })}
            >
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="mb-3">
            <label className="form-label fw-semibold">Description</label>
            <input
              type="text"
              className="form-control"
              placeholder="e.g. Monthly rent, Lunch at Java, KPLC tokens"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              required
            />
          </div>

          <div className="row g-3 mb-3">
            <div className="col-sm-6">
              <label className="form-label fw-semibold">Payment Method</label>
              <select
                className="form-select"
                value={form.payment_mode}
                onChange={(e) => setForm({ ...form, payment_mode: e.target.value })}
              >
                {PAYMENT_METHODS.map((pm) => (
                  <option key={pm} value={pm}>
                    {pm}
                  </option>
                ))}
              </select>
            </div>

            <div className="col-sm-6">
              <label className="form-label fw-semibold">Amount Spent (KES)</label>
              <input
                type="number"
                step="0.01"
                className="form-control"
                placeholder="0.00"
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
                required
              />
            </div>
          </div>

          <div className="mb-4">
            <label className="form-label fw-semibold">Date Spent</label>
            <input
              type="date"
              className="form-control"
              value={form.date_spent}
              onChange={(e) => setForm({ ...form, date_spent: e.target.value })}
              required
            />
          </div>

          <div className="d-flex gap-2">
            <button type="submit" disabled={saving} className="btn btn-navy fw-semibold px-4">
              {saving ? 'Saving...' : 'Save Expense'}
            </button>
            <Link to="/expenses" className="btn btn-light border px-4">
              Cancel
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function Expenses({ items = [], onRefresh }) {
  const safeItems = Array.isArray(items) ? items : [];

  const handleSave = async (data, editId) => {
    const payload = {
      expense_type: data.expense_type,
      description: data.description,
      payment_mode: data.payment_mode || 'M-Pesa',
      amount: data.amount,
      date_spent: data.date_spent,
    };
    if (editId) {
      await api.updateExpense(editId, payload);
    } else {
      await api.createExpense(payload);
    }
    if (onRefresh) await onRefresh();
  };

  const handleDelete = async (id) => {
    await api.deleteExpense(id);
    if (onRefresh) await onRefresh();
  };

  return (
    <Routes>
      <Route
        path="/"
        element={<ExpenseList items={safeItems} onDelete={handleDelete} onRefresh={onRefresh} />}
      />
      <Route path="/add" element={<ExpenseForm items={safeItems} onSave={handleSave} />} />
      <Route path="/edit/:id" element={<ExpenseForm items={safeItems} onSave={handleSave} isEdit />} />
    </Routes>
  );
}
