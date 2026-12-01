export function VoxLogo({ size = 40 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="64" height="64" rx="16" fill="#0F2447" />
      {/* Navigation pathway curve */}
      <path
        d="M16 48C16 35 28 33 32 20C36 33 48 35 48 48"
        stroke="#FAF7F0"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Path beacon node */}
      <circle cx="32" cy="18" r="5" fill="#F59E0B" />
      {/* Voice / acoustic wave arcs */}
      <path
        d="M21 25C18.5 22.5 18.5 17.5 21 15"
        stroke="#0D9488"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path
        d="M43 25C45.5 22.5 45.5 17.5 43 15"
        stroke="#0D9488"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path
        d="M15 29C10.5 24 10.5 16 15 11"
        stroke="#F59E0B"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <path
        d="M49 29C53.5 24 53.5 16 49 11"
        stroke="#F59E0B"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
    </svg>
  );
}
