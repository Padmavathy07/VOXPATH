import { useNavigate } from 'react-router-dom';
import { ArrowRight, Bell, CheckCircle2, Ear, Eye, Smartphone, Volume2 } from 'lucide-react';
import { AmbientBackground } from '../components/AmbientBackground';
import { ThemeToggle } from '../components/ThemeToggle';
import { VoxLogo } from '../components/VoxLogo';
import { usePreferences } from '../contexts/PreferencesContext';

export function ProfileSelectPage() {
  const navigate = useNavigate();
  const { preferences, updatePreferences } = usePreferences();

  const toggleVisual = () => {
    const next = !preferences.visual_assist;
    if (!next && !preferences.hearing_assist) return; // Require at least one profile
    updatePreferences({ visual_assist: next });
  };

  const toggleHearing = () => {
    const next = !preferences.hearing_assist;
    if (!next && !preferences.visual_assist) return;
    updatePreferences({ hearing_assist: next });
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
                VOXPATH
              </h1>
              <p className="hidden min-[400px]:block text-xs font-medium text-slate-500 dark:text-slate-400 truncate">
                Your Inclusive Mobility Partner
              </p>
            </div>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl px-4 sm:px-6 lg:px-8 py-6 sm:py-10 flex-1 flex items-center">
        <section className="vox-card w-full p-6 sm:p-8 space-y-6">
          <div className="text-center space-y-1.5">
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-wide uppercase text-slate-900 dark:text-slate-50">
              SELECT YOUR EXPERIENCES
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 max-w-xl mx-auto">
              Choose one or both profiles. VOXPATH adapts speech, captions, alerts, and contrast to
              your selection.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* VISUAL ASSIST */}
            <button
              type="button"
              onClick={toggleVisual}
              aria-pressed={preferences.visual_assist}
              className={`text-left rounded-2xl border-2 p-6 transition-all space-y-3 ${
                preferences.visual_assist
                  ? 'border-vox-navy dark:border-amber-400 bg-vox-navy text-white shadow-elevated'
                  : 'border-slate-200 dark:border-white/10 bg-slate-50/80 dark:bg-slate-900/50 text-slate-900 dark:text-slate-100 hover:border-slate-400 dark:hover:border-white/30'
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="rounded-xl bg-amber-400/20 p-3">
                  <Eye
                    size={28}
                    className={
                      preferences.visual_assist
                        ? 'text-amber-300'
                        : 'text-vox-navy dark:text-amber-300'
                    }
                  />
                </div>
                {preferences.visual_assist && <CheckCircle2 size={26} className="text-amber-300" />}
              </div>
              <div className="text-xl font-extrabold tracking-wide">VISUAL ASSIST</div>
              <ul className="text-sm space-y-1.5 opacity-90 list-disc list-inside">
                <li>Voice-first interaction & guidance</li>
                <li>Spoken obstacle descriptions</li>
                <li>Strong contrast & large controls</li>
                <li>Screen-reader-friendly navigation</li>
              </ul>
            </button>

            {/* HEARING ASSIST */}
            <button
              type="button"
              onClick={toggleHearing}
              aria-pressed={preferences.hearing_assist}
              className={`text-left rounded-2xl border-2 p-6 transition-all space-y-3 ${
                preferences.hearing_assist
                  ? 'border-vox-teal bg-vox-teal text-white shadow-elevated'
                  : 'border-slate-200 dark:border-white/10 bg-slate-50/80 dark:bg-slate-900/50 text-slate-900 dark:text-slate-100 hover:border-vox-teal'
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="rounded-xl bg-white/20 p-3">
                  <Ear
                    size={28}
                    className={
                      preferences.hearing_assist
                        ? 'text-white'
                        : 'text-vox-teal dark:text-teal-300'
                    }
                  />
                </div>
                {preferences.hearing_assist && <CheckCircle2 size={26} className="text-white" />}
              </div>
              <div className="text-xl font-extrabold tracking-wide">HEARING ASSIST</div>
              <ul className="text-sm space-y-1.5 opacity-90 list-disc list-inside">
                <li>High-contrast visual alerts</li>
                <li>Live captions & transcripts</li>
                <li>Vibration notifications where supported</li>
                <li>Clear visual status indicators</li>
              </ul>
            </button>
          </div>

          {/* Feedback Toggles */}
          <div className="space-y-3 pt-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Alert & Feedback Preferences
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <label className="vox-surface-subtle flex items-center justify-between gap-3 p-4 cursor-pointer min-h-[56px]">
                <span className="flex items-center gap-3 font-semibold text-sm text-slate-900 dark:text-slate-100">
                  <Smartphone size={20} className="text-vox-navy dark:text-amber-300 shrink-0" />
                  <span>Haptic / Vibration</span>
                </span>
                <input
                  type="checkbox"
                  checked={preferences.haptic_enabled}
                  onChange={(e) => updatePreferences({ haptic_enabled: e.target.checked })}
                  className="h-5 w-5 accent-vox-navy dark:accent-amber-400 shrink-0"
                />
              </label>

              <label className="vox-surface-subtle flex items-center justify-between gap-3 p-4 cursor-pointer min-h-[56px]">
                <span className="flex items-center gap-3 font-semibold text-sm text-slate-900 dark:text-slate-100">
                  <Volume2 size={20} className="text-vox-navy dark:text-amber-300 shrink-0" />
                  <span>Voice Announcements</span>
                </span>
                <input
                  type="checkbox"
                  checked={preferences.voice_alerts_enabled}
                  onChange={(e) => updatePreferences({ voice_alerts_enabled: e.target.checked })}
                  className="h-5 w-5 accent-vox-navy dark:accent-amber-400 shrink-0"
                />
              </label>

              <label className="vox-surface-subtle flex items-center justify-between gap-3 p-4 cursor-pointer min-h-[56px]">
                <span className="flex items-center gap-3 font-semibold text-sm text-slate-900 dark:text-slate-100">
                  <Bell size={20} className="text-vox-teal dark:text-teal-300 shrink-0" />
                  <span>Visual Captions</span>
                </span>
                <input
                  type="checkbox"
                  checked={preferences.visual_alerts_enabled}
                  onChange={(e) => updatePreferences({ visual_alerts_enabled: e.target.checked })}
                  className="h-5 w-5 accent-vox-teal shrink-0"
                />
              </label>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <button
              type="button"
              onClick={() => navigate('/onboarding')}
              className="vox-btn-secondary"
            >
              Back
            </button>
            <button
              type="button"
              onClick={() => navigate('/onboarding/preferences')}
              className="vox-btn-primary flex-1 text-base sm:text-lg"
            >
              <span>Continue to Language & Display</span>
              <ArrowRight size={20} />
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}
