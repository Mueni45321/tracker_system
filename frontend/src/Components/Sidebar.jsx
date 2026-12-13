import { NavLink } from 'react-router-dom';
import Logo from './Logo';

export default function Sidebar({ user, onLogout }) {
  const navItems = [
    { to: '/home', label: 'Dashboard' },
    { to: '/income', label: 'Income' },
    { to: '/expenses', label: 'Expenses' },
    { to: '/savings', label: 'Savings' },
    { to: '/profile', label: 'Profile' },
  ];

  if (user?.is_staff) {
    navItems.push({ to: '/admin-users', label: 'Manage Users' });
  }

  return (
    <header className="text-white shadow-sm sticky-top" style={{ backgroundColor: '#0f172a' }}>
      <div className="container-xl px-3 px-md-4 py-2 d-flex flex-wrap align-items-center justify-content-between gap-3">
        {/* Left: Brand Logo */}
        <div className="d-flex align-items-center">
          <Logo lightText={true} />
        </div>

        {/* Center: Horizontal Navigation Tabs */}
        <nav className="d-flex flex-wrap align-items-center gap-1">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `px-3 py-2 rounded-pill text-decoration-none small fw-semibold ${
                  isActive ? 'bg-emerald text-white' : 'text-light opacity-75'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        {/* Right: User Info & Logout */}
        <div className="d-flex align-items-center gap-3">
          <div className="text-end d-none d-sm-block">
            <div className="small fw-semibold text-white">{user?.username}</div>
            <div className="text-emerald" style={{ fontSize: '0.72rem' }}>
              {user?.is_staff ? 'Administrator' : 'Member'}
            </div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="btn btn-sm btn-outline-light rounded-pill px-3"
          >
            Logout
          </button>
        </div>
      </div>

      {/* Logged-In User Details Modal */}
      <div className="modal fade" id="loggedInUserModal" tabIndex="-1" aria-hidden="true">
        <div className="modal-dialog modal-dialog-centered">
          <div className="modal-content border-0 shadow">
            <div className="modal-header text-white" style={{ backgroundColor: '#0f172a' }}>
              <h5 className="modal-title fw-bold">Logged-In User Details</h5>
              <button type="button" className="btn-close btn-close-white" data-bs-dismiss="modal"></button>
            </div>
            <div className="modal-body p-4">
              <ul className="list-group list-group-flush">
                <li className="list-group-item d-flex justify-content-between px-0">
                  <span className="text-muted">Full Name:</span>
                  <strong>{user?.name || 'Not set'}</strong>
                </li>
                <li className="list-group-item d-flex justify-content-between px-0">
                  <span className="text-muted">Username:</span>
                  <strong>{user?.username}</strong>
                </li>
                <li className="list-group-item d-flex justify-content-between px-0">
                  <span className="text-muted">Email:</span>
                  <strong>{user?.email || 'Not provided'}</strong>
                </li>
                <li className="list-group-item d-flex justify-content-between px-0">
                  <span className="text-muted">Role:</span>
                  <strong>{user?.is_staff ? 'Administrator' : 'Standard User'}</strong>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}

