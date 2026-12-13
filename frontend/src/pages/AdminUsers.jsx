import { useState, useEffect } from 'react';
import { Routes, Route, Link, useNavigate, useParams } from 'react-router-dom';
import api from '../services/api';

function formatDateTime(dt) {
  if (!dt) return 'Never';
  const d = new Date(dt);
  if (Number.isNaN(d.getTime())) return dt;
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

// 1. ADMIN USERS LIST TABLE
function AdminUserList({ users, currentUser, loading, onDelete, onRefresh }) {
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');

  const filtered = users.filter((u) => {
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      (u.username || '').toLowerCase().includes(q) ||
      (u.email || '').toLowerCase().includes(q) ||
      (u.name || '').toLowerCase().includes(q);
    const matchesRole =
      roleFilter === 'all' ||
      (roleFilter === 'admin' && u.is_staff) ||
      (roleFilter === 'member' && !u.is_staff);
    return matchesSearch && matchesRole;
  });

  return (
    <div>
      {/* Header */}
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-3">
        <div className="d-flex align-items-center gap-3">
          <div
            className="d-flex align-items-center justify-content-center rounded-circle"
            style={{ width: '56px', height: '56px', backgroundColor: '#dbeafe', fontSize: '1.6rem' }}
          >
            🛡️
          </div>
          <div>
            <h1 className="fw-bold mb-0" style={{ fontSize: '2rem', color: '#0f172a' }}>
              User Management
            </h1>
            <p className="text-muted mb-0">Inspect accounts, view user finances, edit roles, or add users</p>
          </div>
        </div>

        <div className="d-flex gap-2">
          <button type="button" onClick={onRefresh} className="btn btn-light border fw-semibold">
            ↻ Refresh
          </button>
          <Link to="/admin-users/add" className="btn btn-emerald fw-semibold px-3 py-2">
            + Add User
          </Link>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="ci-section-card p-3 mb-4 shadow-sm">
        <div className="row g-2 align-items-center">
          <div className="col-md-8">
            <input
              type="text"
              className="form-control"
              placeholder="Search by full name, username, or email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="col-md-4">
            <select
              className="form-select"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
            >
              <option value="all">All Roles ({users.length})</option>
              <option value="admin">Administrators Only</option>
              <option value="member">Regular Members Only</option>
            </select>
          </div>
        </div>
      </div>

      {/* Users Table */}
      <div className="ci-section-card shadow-sm overflow-hidden">
        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0">
            <thead style={{ backgroundColor: '#f1f5f9' }}>
              <tr>
                <th className="text-muted small fw-bold">User</th>
                <th className="text-muted small fw-bold">Email</th>
                <th className="text-muted small fw-bold">Role</th>
                <th className="text-muted small fw-bold">Last Login</th>
                <th className="text-muted small fw-bold text-end">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="5" className="text-center text-muted py-5">
                    Loading users from SQLite...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan="5" className="text-center text-muted py-5">
                    No users found matching your search.
                  </td>
                </tr>
              ) : (
                filtered.map((u) => (
                  <tr key={u.id}>
                    <td>
                      <div className="fw-bold text-dark">{u.name || u.username}</div>
                      <div className="small text-muted">@{u.username}</div>
                    </td>
                    <td className="text-muted">{u.email || '—'}</td>
                    <td>
                      <span
                        className={`badge rounded-pill px-3 py-2 ${
                          u.is_staff
                            ? 'bg-primary bg-opacity-10 text-primary'
                            : 'bg-success bg-opacity-10 text-success'
                        }`}
                      >
                        {u.is_staff ? 'Administrator' : 'Member'}
                      </span>
                    </td>
                    <td className="small text-muted">{formatDateTime(u.last_login)}</td>
                    <td className="text-end">
                      <Link
                        to={`/admin-users/view/${u.id}`}
                        className="btn btn-sm btn-outline-primary fw-semibold me-2"
                        style={{ borderRadius: '8px' }}
                      >
                        👁️ View
                      </Link>
                      <Link
                        to={`/admin-users/edit/${u.id}`}
                        className="btn btn-sm btn-navy me-2"
                        style={{ borderRadius: '8px' }}
                      >
                        ✏️ Edit
                      </Link>
                      {u.id !== currentUser?.id && (
                        <button
                          type="button"
                          className="btn btn-sm btn-danger"
                          style={{ borderRadius: '8px' }}
                          onClick={() => {
                            if (window.confirm(`Delete user "${u.username}" and all their records?`)) {
                              onDelete(u.id);
                            }
                          }}
                        >
                          🗑️
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// 2. DEDICATED FULL USER DETAIL PAGE (When Admin Clicks "View")
function AdminUserDetailPage({ currentUser, onDelete }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .getAdminUserDetail(id)
      .then((data) => {
        if (active) setDetail(data);
      })
      .catch((err) => {
        if (active) setError(err.message || 'Failed to load user details.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return <div className="text-center text-muted py-5">Loading full user profile & records...</div>;
  }

  if (error || !detail) {
    return (
      <div>
        <Link to="/admin-users" className="text-decoration-none text-muted mb-3 d-inline-block">
          &larr; Back to Users
        </Link>
        <div className="alert alert-danger">{error || 'User not found.'}</div>
      </div>
    );
  }

  const { user, savings, summary, incomes, expenses } = detail;

  return (
    <div>
      {/* Top Breadcrumb & Action Buttons */}
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-3">
        <div>
          <Link to="/admin-users" className="text-decoration-none text-muted small fw-semibold">
            &larr; Back to All Users
          </Link>
          <h2 className="fw-bold mb-0 mt-1">{user.name || user.username}</h2>
          <p className="text-muted small mb-0">
            @{user.username} • {user.email || 'No email'} •{' '}
            <span className="fw-semibold">{user.is_staff ? 'Administrator' : 'Member'}</span>
          </p>
        </div>

        <div className="d-flex gap-2">
          <Link to={`/admin-users/edit/${user.id}`} className="btn btn-navy fw-semibold">
            ✏️ Edit User
          </Link>
          {user.id !== currentUser?.id && (
            <button
              type="button"
              className="btn btn-outline-danger fw-semibold"
              onClick={async () => {
                if (window.confirm(`Permanently delete ${user.username}?`)) {
                  await onDelete(user.id);
                  navigate('/admin-users');
                }
              }}
            >
              🗑️ Delete User
            </button>
          )}
        </div>
      </div>

      {/* Account Metadata Card */}
      <div className="ci-section-card p-4 mb-4 shadow-sm">
        <h6 className="fw-bold mb-3">Account Information</h6>
        <div className="row g-3 small">
          <div className="col-sm-3">
            <div className="text-muted">Full Name</div>
            <div className="fw-semibold fs-6">{user.name || '—'}</div>
          </div>
          <div className="col-sm-3">
            <div className="text-muted">Date Joined</div>
            <div className="fw-semibold">{formatDateTime(user.date_joined)}</div>
          </div>
          <div className="col-sm-3">
            <div className="text-muted">Last Login</div>
            <div className="fw-semibold">{formatDateTime(user.last_login)}</div>
          </div>
          <div className="col-sm-3">
            <div className="text-muted">Active Savings Plan</div>
            <div className="fw-semibold text-primary">
              {savings.rule_type} (Target: KES {Number(savings.monthly_target_amount || 0).toLocaleString()})
            </div>
          </div>
        </div>
      </div>

      {/* 4 Financial KPI Cards for This User */}
      <div className="row g-3 mb-4">
        <div className="col-md-3">
          <div className="kpi-card-income p-3 h-100 shadow-sm">
            <div className="small fw-bold text-muted">TOTAL INCOME</div>
            <div className="fs-4 fw-bold text-emerald mt-1">
              KES {Number(summary.total_income || 0).toLocaleString()}
            </div>
            <div className="small text-muted">{summary.income_count} records</div>
          </div>
        </div>
        <div className="col-md-3">
          <div className="kpi-card-expense p-3 h-100 shadow-sm">
            <div className="small fw-bold text-muted">TOTAL EXPENSES</div>
            <div className="fs-4 fw-bold text-danger mt-1">
              KES {Number(summary.total_expenses || 0).toLocaleString()}
            </div>
            <div className="small text-muted">{summary.expense_count} records</div>
          </div>
        </div>
        <div className="col-md-3">
          <div className="kpi-card-savings p-3 h-100 shadow-sm">
            <div className="small fw-bold text-muted">ACTUAL SAVED</div>
            <div className="fs-4 fw-bold text-primary mt-1">
              KES {Number(summary.actual_saved || 0).toLocaleString()}
            </div>
            <div className="small text-muted">Rule: {savings.rule_type}</div>
          </div>
        </div>
        <div className="col-md-3">
          <div className="ci-section-card p-3 h-100 shadow-sm">
            <div className="small fw-bold text-muted">AVAILABLE BALANCE</div>
            <div className="fs-4 fw-bold text-dark mt-1">
              KES {Number(summary.available_balance || 0).toLocaleString()}
            </div>
            <div className="small text-muted">Net remaining</div>
          </div>
        </div>
      </div>

      {/* Complete Income & Expense Ledgers for This User */}
      <div className="row g-4">
        <div className="col-lg-6">
          <div className="ci-section-card shadow-sm overflow-hidden">
            <div className="p-3 bg-white border-bottom fw-bold">
              Income History ({incomes.length})
            </div>
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0 small">
                <thead style={{ backgroundColor: '#f1f5f9' }}>
                  <tr>
                    <th>Date</th>
                    <th>Occupation</th>
                    <th>Source</th>
                    <th className="text-end">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {incomes.length === 0 ? (
                    <tr>
                      <td colSpan="4" className="text-center text-muted py-4">
                        No income records for this user.
                      </td>
                    </tr>
                  ) : (
                    incomes.map((inc) => (
                      <tr key={inc.id}>
                        <td>{inc.date_received}</td>
                        <td className="fw-semibold">{inc.occupation}</td>
                        <td>{inc.source}</td>
                        <td className="text-end text-emerald fw-bold">
                          KES {Number(inc.amount || 0).toLocaleString()}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="col-lg-6">
          <div className="ci-section-card shadow-sm overflow-hidden">
            <div className="p-3 bg-white border-bottom fw-bold">
              Expense History ({expenses.length})
            </div>
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0 small">
                <thead style={{ backgroundColor: '#f1f5f9' }}>
                  <tr>
                    <th>Date</th>
                    <th>Category</th>
                    <th>Description</th>
                    <th className="text-end">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {expenses.length === 0 ? (
                    <tr>
                      <td colSpan="4" className="text-center text-muted py-4">
                        No expense records for this user.
                      </td>
                    </tr>
                  ) : (
                    expenses.map((exp) => (
                      <tr key={exp.id}>
                        <td>{exp.date_spent}</td>
                        <td>
                          <span className="badge bg-light text-dark border">{exp.expense_type}</span>
                        </td>
                        <td>{exp.description}</td>
                        <td className="text-end text-danger fw-bold">
                          KES {Number(exp.amount || 0).toLocaleString()}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// 3. ADD / EDIT USER FORM
function AdminUserForm({ users, onRefresh, isEdit = false }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const existing = isEdit ? users.find((u) => u.id === Number(id)) : null;

  const [form, setForm] = useState({
    name: existing?.name || '',
    username: existing?.username || '',
    email: existing?.email || '',
    password: '',
    is_staff: existing?.is_staff || false,
  });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      if (isEdit && existing) {
        const payload = {
          name: form.name,
          username: form.username,
          email: form.email,
          is_staff: form.is_staff,
        };
        if (form.password.trim()) {
          payload.password = form.password;
        }
        await api.updateAdminUser(existing.id, payload);
      } else {
        await api.createAdminUser(form);
      }
      await onRefresh();
      navigate('/admin-users');
    } catch (err) {
      setError(err.message || 'Failed to save user.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ maxWidth: '540px' }} className="mx-auto">
      <Link to="/admin-users" className="text-decoration-none text-muted mb-3 d-inline-block">
        &larr; Back to User Management
      </Link>

      <div className="ci-section-card p-4 shadow-sm">
        <h4 className="fw-bold mb-3">{isEdit ? `Edit User: ${existing?.username}` : 'Create New User'}</h4>
        {error && <div className="alert alert-danger py-2 small">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="mb-3">
            <label className="form-label fw-semibold">Full Name</label>
            <input
              type="text"
              className="form-control"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>

          <div className="mb-3">
            <label className="form-label fw-semibold">Username</label>
            <input
              type="text"
              className="form-control"
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
              required
            />
          </div>

          <div className="mb-3">
            <label className="form-label fw-semibold">Email</label>
            <input
              type="email"
              className="form-control"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </div>

          <div className="mb-3">
            <label className="form-label fw-semibold">
              {isEdit ? 'Reset Password (leave blank to keep current)' : 'Password'}
            </label>
            <input
              type="password"
              className="form-control"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              required={!isEdit}
            />
          </div>

          {isEdit && (
            <div className="form-check mb-4">
              <input
                className="form-check-input"
                type="checkbox"
                id="isStaffCheck"
                checked={form.is_staff}
                onChange={(e) => setForm({ ...form, is_staff: e.target.checked })}
              />
              <label className="form-check-label fw-semibold" htmlFor="isStaffCheck">
                Administrator Privileges (Staff Access)
              </label>
            </div>
          )}

          <div className="d-flex gap-2">
            <button type="submit" disabled={saving} className="btn btn-emerald fw-semibold px-4">
              {saving ? 'Saving...' : isEdit ? 'Update User' : 'Create User'}
            </button>
            <Link to="/admin-users" className="btn btn-light border px-4">
              Cancel
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function AdminUsers({ currentUser }) {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadUsers = async () => {
    setLoading(true);
    try {
      const data = await api.getAdminUsers();
      setUsers(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Failed to load users:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const handleDelete = async (id) => {
    await api.deleteAdminUser(id);
    await loadUsers();
  };

  return (
    <Routes>
      <Route
        path="/"
        element={
          <AdminUserList
            users={users}
            currentUser={currentUser}
            loading={loading}
            onDelete={handleDelete}
            onRefresh={loadUsers}
          />
        }
      />
      <Route path="/add" element={<AdminUserForm users={users} onRefresh={loadUsers} />} />
      <Route path="/edit/:id" element={<AdminUserForm users={users} onRefresh={loadUsers} isEdit />} />
      <Route
        path="/view/:id"
        element={<AdminUserDetailPage currentUser={currentUser} onDelete={handleDelete} />}
      />
    </Routes>
  );
}
