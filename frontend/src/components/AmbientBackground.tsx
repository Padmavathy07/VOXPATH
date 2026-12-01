import { useTheme } from '../contexts/ThemeContext';

export function AmbientBackground() {
  const { isDark } = useTheme();

  return (
    <div
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
      aria-hidden="true"
    >
      {/* Top-left / center soft indigo radial glow */}
      <div
        className="vox-animate-mesh-a absolute -top-32 -left-24 h-[38rem] w-[38rem] rounded-full blur-3xl"
        style={{
          background: isDark
            ? 'radial-gradient(circle, rgba(99, 102, 241, 0.14) 0%, rgba(99, 102, 241, 0) 70%)'
            : 'radial-gradient(circle, rgba(99, 102, 241, 0.09) 0%, rgba(99, 102, 241, 0) 70%)',
        }}
      />
      {/* Bottom-right warm amber radial glow */}
      <div
        className="vox-animate-mesh-b absolute -bottom-36 -right-24 h-[40rem] w-[40rem] rounded-full blur-3xl"
        style={{
          background: isDark
            ? 'radial-gradient(circle, rgba(245, 158, 11, 0.09) 0%, rgba(245, 158, 11, 0) 70%)'
            : 'radial-gradient(circle, rgba(245, 158, 11, 0.10) 0%, rgba(245, 158, 11, 0) 70%)',
        }}
      />
    </div>
  );
}
