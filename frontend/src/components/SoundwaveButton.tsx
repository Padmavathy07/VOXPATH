import React from 'react';

interface SoundwaveButtonProps {
  active?: boolean;
  children: React.ReactNode;
  className?: string;
}

export function SoundwaveButton({
  active = false,
  children,
  className = '',
}: SoundwaveButtonProps) {
  return (
    <div className={`relative inline-flex items-center justify-center ${className}`}>
      {/* Delicate static concentric soundwave arcs */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute -inset-2 rounded-2xl border border-amber-400/35 dark:border-amber-300/30 ${
          active ? 'vox-animate-wave-1' : ''
        }`}
      />
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute -inset-4 rounded-3xl border border-amber-400/20 dark:border-amber-300/15 ${
          active ? 'vox-animate-wave-2' : ''
        }`}
      />
      <div className="relative z-10">{children}</div>
    </div>
  );
}
