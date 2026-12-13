import { useState, useMemo } from 'react';
import { Routes, Route, Link, useNavigate, useParams } from 'react-router-dom';
import api from '../services/api';

const PAYMENT_METHODS = ['M-Pesa', 'Bank Transfer', 'Cash', 'Card', 'Airtel Money'];
const PAGE_SIZE = 8;

function parseMpesaIncomeSms(smsText) {
  const result = {};

  const amountMatch = smsText.match(/(?:Ksh|KES)\.?\s*([\d,]+(?:\.\d{1,2})?)/i);
  if (amountMatch) {
    result.amount = amountMatch[1].replace(/,/g, '');
  }

  const fromMatch = smsText.match(
    /received\s+(?:Ksh|KES)\.?\s*[\d,.]+\s+from\s+(.+?)(?:\s+on\s+|\s+\d{10}|\.)/i
  );
  if (fromMatch) {
    result.occupation = fromMatch[1].trim();
    result.source = 'M-Pesa Payout';
  }

  const dateMatch = smsText.match(/\bon\s+(\d{1,2})\/(\d{1,2})\/(\d{2,4})\b/i);
  if (dateMatch) {
    const day = dateMatch[1].padStart(2, '0');
    const month = dateMatch[2].padStart(2, '0');
    const rawYear = dateMatch[3];
    const year = rawYear.length === 2 ? `20${rawYear}` : rawYear;
    result.date_received = `${year}-${month}-${day}`;
  }

  result.payment_mode = 'M-Pesa';
  return result;
}

function getSourceBadgeStyle(source = '') {
  const s = source.toLowerCase();
  if (s.includes('salary') || s.includes('job') || s.includes('wage')) {
    return { backgroundColor: '#d1fae5', color: '#047857' };
  }
  if (s.includes('freelance') || s.includes('payout') || s.includes('side')) {
    return { backgroundColor: '#dbeafe', color: '#1d4ed8' };
  }
  if (s.includes('business') || s.includes('consult') || s.includes('profit')) {
    return { backgroundColor: '#ede9fe', color: '#6d28d9' };
  }
  return { backgroundColor: '#f1f5f9', color: '#334155' };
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

function IncomeList({ items, onDelete, onRefresh }) {
  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState('all');
  const [sourceFilter, setSourceFilter] = useState('all');
  const [paymentFilter, setPaymentFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [refreshing, setRefreshing] = useState(false);

  const safeItems = Array.isArray(items) ? items : [];

  const now = new Date();
  const currentMonthPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  const thisMonthIncome = safeItems
    .filter((i) => (i.date_received || '').startsWith(currentMonthPrefix))
    .reduce((sum, i) => sum + Number(i.amount || 0), 0);

  const totalAllIncome = safeItems.reduce((sum, i) => sum + Number(i.amount || 0), 0);

  const uniqueMonths = new Set(
    safeItems.map((i) => (i.date_received || '').slice(0, 7)).filter(Boolean)
  );
  const avgMonthlyIncome =
    uniqueMonths.size > 0 ? Math.round(totalAllIncome / uniqueMonths.size) : 0;

  const uniqueSources = useMemo(() => {
    const set = new Set(safeItems.map((i) => i.source).filter(Boolean));
    return Array.from(set);
  }, [safeItems]);

  const filteredItems = useMemo(() => {
    return safeItems.filter((item) => {
      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q ||
        (item.occupation || '').toLowerCase().includes(q) ||
        (item.source || '').toLowerCase().includes(q) ||
        (item.payment_mode || '').toLowerCase().includes(q);

      let matchesDate = true;
      if (dateFilter === 'month') {
        matchesDate = (item.date_received || '').startsWith(currentMonthPrefix);
      } else if (dateFilter === '30days' && item.date_received) {
        const diffDays = (now - new Date(item.date_received)) / (1000 * 60 * 60 * 24);
        matchesDate = diffDays >= 0 && diffDays <= 30;
      }

      const matchesSource = sourceFilter === 'all' || item.source === sourceFilter;
      const itemMode = item.payment_mode || 'M-Pesa';
      const matchesPayment = paymentFilter === 'all' || itemMode === paymentFilter;

      return matchesSearch && matchesDate && matchesSource && matchesPayment;
    });
  }, [safeItems, search, dateFilter, sourceFilter, paymentFilter, currentMonthPrefix]);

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
            style={{ width: '56px', height: '56px', backgroundColor: '#d1fae5', fontSize: '1.6rem' }}
          >
            💰
          </div>
          <div>
            <h1 className="fw-bold mb-0" style={{ fontSize: '2rem', color: '#0f172a' }}>
              Income
            </h1>
            <p className="text-muted mb-0">Track all your income sources</p>
          </div>
        </div>

        <Link to="/income/add" className="btn btn-emerald fw-semibold px-3 py-2">
          + Add Income
        </Link>
      </div>

      {/* 3 Pastel KPI Cards */}
      <div className="row g-3 mb-4">
        <div className="col-md-4">
          <div className="kpi-card-income p-4 h-100 d-flex align-items-center gap-3 shadow-sm">
            <div className="kpi-icon-income">↗</div>
            <div>
              <div className="small fw-semibold text-dark opacity-75">Total Income</div>
              <div className="fs-3 fw-bold" style={{ color: '#047857' }}>
                KES {(thisMonthIncome > 0 ? thisMonthIncome : totalAllIncome).toLocaleString()}
              </div>
              <div className="small text-muted">
                {thisMonthIncome > 0 ? 'This month' : 'All recorded income'}
              </div>
            </div>
          </div>
        </div>

        <div className="col-md-4">
          <div className="kpi-card-savings p-4 h-100 d-flex align-items-center gap-3 shadow-sm">
            <div className="kpi-icon-savings">📅</div>
            <div>
              <div className="small fw-semibold text-dark opacity-75">Average Monthly Income</div>
              <div className="fs-3 fw-bold" style={{ color: '#1d4ed8' }}>
                KES {avgMonthlyIncome.toLocaleString()}
              </div>
              <div className="small text-muted">Based on your records</div>
            </div>
          </div>
        </div>

        <div className="col-md-4">
          <div className="kpi-card-income p-4 h-100 d-flex align-items-center gap-3 shadow-sm">
            <div className="kpi-icon-income">👛</div>
            <div>
              <div className="small fw-semibold text-dark opacity-75">Total Records</div>
              <div className="fs-3 fw-bold text-dark">{safeItems.length}</div>
              <div className="small text-muted">Income entries</div>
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
                placeholder="Search income..."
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
              <option value="all">📅 All Dates</option>
              <option value="month">This Month</option>
              <option value="30days">Last 30 Days</option>
            </select>
          </div>

          <div className="col-sm-4 col-lg-2">
            <select
              className="form-select"
              value={sourceFilter}
              onChange={(e) => {
                setSourceFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="all">💼 All Sources</option>
              {uniqueSources.map((src) => (
                <option key={src} value={src}>
                  {src}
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
              <option value="all">💳 All Payment Methods</option>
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
              className="btn btn-outline-success fw-semibold"
              style={{ borderRadius: '10px' }}
            >
              {refreshing ? 'Refreshing...' : '↻ Refresh'}
            </button>
          </div>
        </div>
      </div>

      {/* Income Records Table Card */}
      <div className="ci-section-card shadow-sm overflow-hidden">
        <div className="p-4 pb-3 d-flex align-items-center gap-2">
          <span className="fs-5">☰</span>
          <h5 className="fw-bold mb-0">Income Records</h5>
        </div>

        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0">
            <thead style={{ backgroundColor: '#f1f5f9' }}>
              <tr>
                <th className="text-muted small fw-bold">Date</th>
                <th className="text-muted small fw-bold">Source</th>
                <th className="text-muted small fw-bold">Occupation</th>
                <th className="text-muted small fw-bold">Payment Method</th>
                <th className="text-muted small fw-bold">Amount</th>
                <th className="text-muted small fw-bold text-end">Actions</th>
              </tr>
            </thead>
            <tbody>
              {paginatedItems.length === 0 ? (
                <tr>
                  <td colSpan="6" className="text-center text-muted py-5">
                    No income records match your filters. Click <strong>+ Add Income</strong> to record earnings.
                  </td>
                </tr>
              ) : (
                paginatedItems.map((item) => {
                  const srcStyle = getSourceBadgeStyle(item.source);
                  const mode = item.payment_mode || 'M-Pesa';
                  const payBadge = getPaymentBadge(mode);

                  return (
                    <tr key={item.id}>
                      <td className="text-dark fw-medium">
                        <span className="text-muted me-2">📅</span>
                        {formatDisplayDate(item.date_received)}
                      </td>
                      <td>
                        <span
                          className="badge rounded-pill px-3 py-2 fw-semibold"
                          style={srcStyle}
                        >
                          {item.source}
                        </span>
                      </td>
                      <td className="fw-medium text-dark">{item.occupation}</td>
                      <td>
                        <span
                          className="badge rounded-pill px-3 py-2 fw-semibold"
                          style={payBadge.style}
                        >
                          {payBadge.icon} {mode}
                        </span>
                      </td>
                      <td className="fw-bold" style={{ color: '#047857' }}>
                        KES {Number(item.amount || 0).toLocaleString()}
                      </td>
                      <td className="text-end">
                        <Link
                          to={`/income/edit/${item.id}`}
                          title="Edit Income"
                          className="btn btn-sm btn-navy me-2"
                          style={{ padding: '0.35rem 0.6rem', borderRadius: '8px' }}
                        >
                          ✏️
                        </Link>
                        <button
                          type="button"
                          title="Delete Income"
                          className="btn btn-sm btn-danger"
                          style={{ padding: '0.35rem 0.6rem', borderRadius: '8px' }}
                          onClick={() => {
                            if (window.confirm('Delete this income record?')) onDelete(item.id);
                          }}
                        >
                          🗑️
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

function IncomeForm({ items, onSave, isEdit = false }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const existing = isEdit ? items.find((i) => i.id === Number(id)) : null;

  const [form, setForm] = useState(
    existing
      ? {
          occupation: existing.occupation || '',
          source: existing.source || 'Salary',
          payment_mode: existing.payment_mode || 'M-Pesa',
          amount: existing.amount || '',
          date_received: existing.date_received || new Date().toISOString().split('T')[0],
        }
      : {
          occupation: '',
          source: 'Salary',
          payment_mode: 'M-Pesa',
          amount: '',
          date_received: new Date().toISOString().split('T')[0],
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
    const parsed = parseMpesaIncomeSms(text);
    setForm((prev) => ({
      ...prev,
      ...parsed,
    }));
    if (parsed.amount) {
      setSmsNotice(`Detected KES ${Number(parsed.amount).toLocaleString()} via M-Pesa!`);
    } else {
      setSmsNotice('Paste a Safaricom M-Pesa confirmation SMS to auto-fill.');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await onSave(form, existing?.id);
      navigate('/income');
    } catch (err) {
      setError(err.message || 'Failed to save income.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ maxWidth: '580px' }} className="mx-auto">
      <Link to="/income" className="text-decoration-none text-muted mb-3 d-inline-block fw-medium">
        &larr; Back to Income
      </Link>

      <div className="ci-section-card p-4 shadow-sm">
        <h4 className="fw-bold mb-1">{isEdit ? 'Edit Income' : 'Add New Income'}</h4>
        <p className="text-muted small mb-3">Record earnings manually or paste an M-Pesa SMS below</p>

        {!isEdit && (
          <div
            className="p-3 mb-4 rounded-3"
            style={{ backgroundColor: '#ecfdf5', border: '1px dashed #10b981' }}
          >
            <label className="form-label small fw-bold text-dark mb-1">
              📱 Quick Auto-Fill from M-Pesa SMS (Optional)
            </label>
            <textarea
              rows="2"
              className="form-control form-control-sm"
              placeholder='Paste Safaricom message e.g. "SJ48K30XY2 Confirmed. You have received Ksh25,000.00 from ACME LTD on 13/12/26..."'
              value={smsText}
              onChange={(e) => handleSmsPaste(e.target.value)}
            />
            {smsNotice && <div className="small text-emerald fw-semibold mt-1">{smsNotice}</div>}
          </div>
        )}

        {error && <div className="alert alert-danger py-2 small">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="mb-3">
            <label className="form-label fw-semibold">Source Category</label>
            <div className="d-flex flex-wrap gap-2 mb-2">
              {['Salary', 'Freelance', 'Business', 'M-Pesa Payout', 'Bonus'].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  className={`btn btn-sm rounded-pill ${
                    form.source === preset ? 'btn-emerald fw-semibold' : 'btn-light border'
                  }`}
                  onClick={() => setForm({ ...form, source: preset })}
                >
                  {preset}
                </button>
              ))}
            </div>
            <input
              type="text"
              className="form-control"
              placeholder="e.g. Salary, Freelance, Business"
              value={form.source}
              onChange={(e) => setForm({ ...form, source: e.target.value })}
              required
            />
          </div>

          <div className="mb-3">
            <label className="form-label fw-semibold">Occupation / Client Description</label>
            <input
              type="text"
              className="form-control"
              placeholder="e.g. Software Developer, Web Development"
              value={form.occupation}
              onChange={(e) => setForm({ ...form, occupation: e.target.value })}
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
              <label className="form-label fw-semibold">Amount (KES)</label>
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
            <label className="form-label fw-semibold">Date Received</label>
            <input
              type="date"
              className="form-control"
              value={form.date_received}
              onChange={(e) => setForm({ ...form, date_received: e.target.value })}
              required
            />
          </div>

          <div className="d-flex gap-2">
            <button type="submit" disabled={saving} className="btn btn-emerald fw-semibold px-4">
              {saving ? 'Saving...' : 'Save Income'}
            </button>
            <Link to="/income" className="btn btn-light border px-4">
              Cancel
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function Income({ items = [], onRefresh }) {
  const safeItems = Array.isArray(items) ? items : [];

  const handleSave = async (data, editId) => {
    const payload = {
      occupation: data.occupation,
      source: data.source,
      payment_mode: data.payment_mode || 'M-Pesa',
      amount: data.amount,
      date_received: data.date_received,
    };
    if (editId) {
      await api.updateIncome(editId, payload);
    } else {
      await api.createIncome(payload);
    }
    if (onRefresh) await onRefresh();
  };

  const handleDelete = async (id) => {
    await api.deleteIncome(id);
    if (onRefresh) await onRefresh();
  };

  return (
    <Routes>
      <Route
        path="/"
        element={<IncomeList items={safeItems} onDelete={handleDelete} onRefresh={onRefresh} />}
      />
      <Route path="/add" element={<IncomeForm items={safeItems} onSave={handleSave} />} />
      <Route path="/edit/:id" element={<IncomeForm items={safeItems} onSave={handleSave} isEdit />} />
    </Routes>
  );
}
