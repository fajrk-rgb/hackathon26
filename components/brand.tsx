export function Brand() {
  return (
    <div className="brand">
      <svg viewBox="0 0 44 44" width="39" aria-hidden>
        <rect width="44" height="44" rx="16" fill="currentColor" />
        <path
          d="M22 10v22m-11-12h22"
          stroke="var(--mark,white)"
          strokeWidth="7"
          strokeLinecap="round"
        />
        <path d="M24 32l-11 5 2-8" fill="var(--mark,white)" />
      </svg>
      ShifaCare
    </div>
  );
}
export function Avatar({ size = 42 }: { size?: number }) {
  return (
    <svg
      className="saathi"
      width={size}
      height={size}
      viewBox="0 0 60 60"
      aria-hidden
    >
      <rect width="60" height="60" rx="21" fill="#087f68" />
      <path
        d="M15 24q0-7 7-7h16q8 0 8 8v10q0 7-8 7H26l-8 5v-6q-4-2-4-7Z"
        fill="white"
      />
      <path
        d="M23 27v3m14-3v3m-11 5q4 4 8 0"
        fill="none"
        stroke="#087f68"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path d="M45 5q0 8 8 8-8 0-8 8 0-8-8-8 8 0 8-8" fill="#d5f883" />
    </svg>
  );
}
