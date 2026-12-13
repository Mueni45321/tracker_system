export default function Logo({ lightText = true }) {
  return (
    <div className="d-flex align-items-center gap-2">
      <svg width="34" height="34" viewBox="0 0 36 36" fill="none">
        <rect width="36" height="36" rx="8" fill="#10B981" />
        <path d="M10 22L15 17L19 21L26 13" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M21 13H26V18" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className={`fw-bold fs-4 ${lightText ? 'text-white' : 'text-dark'}`}>
        Citracker
      </span>
    </div>
  );
}
