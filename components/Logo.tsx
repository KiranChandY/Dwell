/** The Dwell mark: a home with its door open and the light on. A place to come in and stay. */
export function Mark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <defs><linearGradient id="dw-sky" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#1F78F0" /><stop offset="1" stopColor="#4FA6FA" /></linearGradient></defs>
      <rect width="64" height="64" rx="16" fill="url(#dw-sky)" />
      <path d="M11 31 32 14l21 17" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M18 27v22h28V27" fill="none" stroke="#fff" strokeWidth="5" strokeLinejoin="round" />
      <path d="M27 49V40a5 5 0 0 1 10 0v9z" fill="#FFE7A8" />
    </svg>
  );
}
export function Logo() {
  return <span className="dw-logo"><Mark size={32} /><strong>Dwell</strong></span>;
}
