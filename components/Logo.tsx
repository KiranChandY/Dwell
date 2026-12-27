/** The Dwell mark: a home with its door open and the light on. A place to come in and stay. */
export function Mark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <rect width="64" height="64" rx="16" fill="var(--accent)" />
      <path d="M11 31 32 14l21 17" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M18 27v22h28V27" fill="none" stroke="#fff" strokeWidth="5" strokeLinejoin="round" />
      <path d="M27 49V40a5 5 0 0 1 10 0v9z" fill="#FFE7A8" />
    </svg>
  );
}
export function Logo() {
  return <span className="dw-logo"><Mark size={30} /><strong>Dwell</strong></span>;
}
