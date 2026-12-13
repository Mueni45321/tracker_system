export default function Profile({ user }) {
  return (
    <div>
      <h2 className="fw-bold mb-1">My Profile</h2>
      <p className="text-muted small mb-4">Your account information and workspace preferences</p>

      <div className="card border-0 shadow-sm p-4" style={{ maxWidth: '520px' }}>
        <ul className="list-group list-group-flush">
          <li className="list-group-item d-flex justify-content-between px-0">
            <span className="text-muted">Full Name</span>
            <strong>{user?.name}</strong>
          </li>
          <li className="list-group-item d-flex justify-content-between px-0">
            <span className="text-muted">Username</span>
            <strong>{user?.username}</strong>
          </li>
          <li className="list-group-item d-flex justify-content-between px-0">
            <span className="text-muted">Email</span>
            <strong>{user?.email}</strong>
          </li>
          <li className="list-group-item d-flex justify-content-between px-0">
            <span className="text-muted">Account Type</span>
            <strong>{user?.is_staff ? 'Administrator' : 'Standard User'}</strong>
          </li>
        </ul>
      </div>
    </div>
  );
}
