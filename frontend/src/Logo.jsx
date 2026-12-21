// Vibely logo: a gradient app tile with a chat bubble holding a heart.
export const Logo = ({ size = 40, text = true }) => (
  <span className="d-inline-flex align-items-center gap-2">
    <svg width={size} height={size} viewBox="0 0 64 64" aria-label="Vibely logo">
      <defs><linearGradient id="vg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#7c3aed" /><stop offset=".55" stopColor="#ec4899" /><stop offset="1" stopColor="#f59e0b" /></linearGradient></defs>
      <rect width="64" height="64" rx="18" fill="url(#vg)" />
      <path d="M18 12h28a8 8 0 0 1 8 8v16a8 8 0 0 1-8 8H30l-10 8v-8h-2a8 8 0 0 1-8-8V20a8 8 0 0 1 8-8z" fill="#fff" />
      <path d="M32 37s-10-6-10-12a5 5 0 0 1 10-2 5 5 0 0 1 10 2c0 6-10 12-10 12z" fill="url(#vg)" />
    </svg>
    {text && <span className="fw-bolder fs-4 text-brand">Vibely</span>}
  </span>
);
