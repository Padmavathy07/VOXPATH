import { useNavigate } from 'react-router-dom';
import { Check, Languages, Sliders, Volume2 } from 'lucide-react';
import { AmbientBackground } from '../components/AmbientBackground';
import { ThemeToggle } from '../components/ThemeToggle';
import { VoxLogo } from '../components/VoxLogo';
import { usePreferences } from '../contexts/PreferencesContext';
import { useSpeechOutput } from '../hooks/useSpeechOutput';
import { LanguageCode, TextSize } from '../types';

export function LanguageSetupPage() {
  const navigate = useNavigate();
  const { preferences, updatePreferences, setHasOnboarded } = usePreferences();
  const { speak } = useSpeechOutput();

  const finishOnboarding = () => {
    setHasOnboarded(true);
    navigate('/dashboard');
  };

  return (
    <div className="relative min-h-[100dvh] bg-[#FAF9F6] dark:bg-[#12161F] text-slate-900 dark:text-slate-50 flex flex-col">
      <AmbientBackground />

      <header className="sticky top-0 z-20 h-16 border-b border-slate-200/80 dark:border-white/10 bg-[#FAF9F6]/85 dark:bg-[#12161F]/85 backdrop-blur-md">
        <div className="mx-auto flex h-full w-full max-w-5xl items-center justify-between px-4 sm:px-6 lg:px-8 gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <VoxLogo size={40} />
            <div className="min-w-0">
              <h1 className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-slate-50 truncate">
                Language & Display Setup
              </h1>
              <p className="hidden min-[400px]:block text-xs text-slate-500 dark:text-slate-400 truncate">
                Customize how VOXPATH communicates with you
              </p>
            </div>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl px-4 sm:px-6 lg:px-8 py-6 sm:py-10 flex-1 flex items-center">
        <section className="vox-card w-full p-6 sm:p-8 space-y-6">
          <div className="space-y-3">
            <label className="flex items-center gap-2 font-bold text-lg text-slate-900 dark:text-slate-50">
              <Languages size={20} />
              <span>Preferred Conversation Language</span>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { code: 'en', title: 'English', sub: 'Clear English voice & text' },
                { code: 'ta', title: 'தமிழ் (Tamil)', sub: 'Tamil script & ta-IN speech' },
                { code: 'tanglish', title: 'Tanglish (Mixed)', sub: 'Natural Tamil-English mix' },
              ].map((lang) => {
                const selected = preferences.language === lang.code;
                return (
                  <button
                    key={lang.code}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => updatePreferences({ language: lang.code as LanguageCode })}
                    className={`rounded-xl border-2 p-4 text-left transition-all ${
                      selected
                        ? 'border-vox-navy dark:border-amber-400 bg-vox-navy text-white'
                        : 'border-slate-200 dark:border-white/10 bg-slate-50/80 dark:bg-slate-900/50 text-slate-900 dark:text-slate-100 hover:border-slate-400 dark:hover:border-white/30'
                    }`}
                  >
                    <div className="font-bold text-base">{lang.title}</div>
                    <div className="text-xs opacity-85 mt-1">{lang.sub}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label
                htmlFor="setup-text-size"
                className="flex items-center gap-2 font-bold text-slate-900 dark:text-slate-100"
              >
                <Sliders size={18} />
                <span>Text Size</span>
              </label>
              <select
                id="setup-text-size"
                value={preferences.text_size}
                onChange={(e) => updatePreferences({ text_size: e.target.value as TextSize })}
                className="vox-input font-semibold min-h-[48px]"
              >
                <option value="normal">Standard (16px)</option>
                <option value="large">Large Text (18px)</option>
                <option value="xlarge">Extra Large Text (20px)</option>
              </select>
            </div>

            <div className="flex items-end">
              <label className="vox-surface-subtle flex w-full items-center justify-between px-4 py-3 min-h-[48px] cursor-pointer">
                <span className="font-bold text-slate-900 dark:text-slate-100">
                  High-Contrast Mode
                </span>
                <input
                  type="checkbox"
                  checked={preferences.high_contrast}
                  onChange={(e) => updatePreferences({ high_contrast: e.target.checked })}
                  className="h-5 w-5 accent-vox-navy dark:accent-amber-400"
                />
              </label>
            </div>
          </div>

          <div className="vox-surface-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4">
            <div className="text-sm font-medium text-slate-700 dark:text-slate-300">
              Preview voice output in your selected language & speed ({preferences.speech_rate}x).
            </div>
            <button
              type="button"
              onClick={() =>
                speak(
                  preferences.language === 'tanglish'
                    ? 'Vanakkam! VOXPATH ungaloda inclusive mobility partner.'
                    : preferences.language === 'ta'
                      ? 'வணக்கம்! VOXPATH உங்கள் பயணத்திற்கு உதவத் தயாராக உள்ளது.'
                      : 'Hello! VOXPATH is ready to assist your journey.'
                )
              }
              className="vox-btn-secondary py-2 px-4 shrink-0"
            >
              <Volume2 size={18} />
              <span>Test Voice</span>
            </button>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <button
              type="button"
              onClick={() => navigate('/onboarding/profile')}
              className="vox-btn-secondary"
            >
              Back
            </button>
            <button
              type="button"
              onClick={finishOnboarding}
              className="vox-btn-teal flex-1 text-base sm:text-lg"
            >
              <Check size={22} />
              <span>Start Journey</span>
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}
