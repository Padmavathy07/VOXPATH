import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../contexts/ThemeContext';

export function ThemeToggle() {
  const { isDark, toggleTheme } = useTheme();

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isDark}
      aria-label="Toggle color theme"
      onClick={toggleTheme}
      className="relative inline-flex items-center rounded-full border border-slate-200/90 dark:border-white/15 bg-slate-100/90 dark:bg-[#1B2230] p-1 text-xs font-semibold transition-colors min-h-[40px]"
      title={isDark ? 'Switch to Light theme' : 'Switch to Dark theme'}
    >
      <span
        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 transition-all ${
          !isDark
            ? 'bg-white text-slate-900 shadow-sm'
            : 'text-slate-400 hover:text-slate-200'
        }`}
      >
        <Sun size={14} />
        <span className="hidden sm:inline">Light</span>
      </span>
      <span
        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 transition-all ${
          isDark
            ? 'bg-amber-400 text-slate-950 shadow-sm font-bold'
            : 'text-slate-600 hover:text-slate-900'
        }`}
      >
        <Moon size={14} />
        <span className="hidden sm:inline">Dark</span>
      </span>
    </button>
  );
}
