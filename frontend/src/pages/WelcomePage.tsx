import { useNavigate } from 'react-router-dom';
import { ArrowRight, Ear, Eye, MapPin, Mic, ShieldCheck, Volume2 } from 'lucide-react';
import { AmbientBackground } from '../components/AmbientBackground';
import { SoundwaveButton } from '../components/SoundwaveButton';
import { ThemeToggle } from '../components/ThemeToggle';
import { VoxLogo } from '../components/VoxLogo';
import { useSpeechOutput } from '../hooks/useSpeechOutput';

export function WelcomePage() {
  const navigate = useNavigate();
  const { speak } = useSpeechOutput();

  return (
    <div className="relative min-h-[100dvh] bg-[#FAF9F6] dark:bg-[#12161F] text-slate-900 dark:text-slate-50 flex flex-col justify-between">
      <AmbientBackground />

      <header className="sticky top-0 z-20 h-16 border-b border-slate-200/80 dark:border-white/10 bg-[#FAF9F6]/85 dark:bg-[#12161F]/85 backdrop-blur-md">
        <div className="mx-auto flex h-full w-full max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8 gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <VoxLogo size={40} />
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-extrabold tracking-tight text-slate-900 dark:text-slate-50 truncate">
                VOXPATH
              </h1>
              <p className="hidden min-[400px]:block text-xs font-medium text-slate-500 dark:text-slate-400 truncate">
                Your Voice. Your Path. Your Independence.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <ThemeToggle />
            <button
              type="button"
              onClick={() => navigate('/auth')}
              className="vox-btn-secondary text-sm py-2 px-3.5 min-h-[44px]"
            >
              Sign In / Account
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex-1 w-full max-w-6xl px-4 sm:px-6 lg:px-8 py-6 sm:py-10 flex items-center">
        <section className="vox-card w-full p-6 sm:p-10 space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full bg-amber-400/15 dark:bg-amber-400/15 border border-amber-500/30 px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider text-amber-900 dark:text-amber-300">
            Your Voice. Your Path. Your Independence.
          </div>

          <div className="space-y-3 max-w-4xl">
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-slate-50 leading-tight">
              Navigate public spaces with voice-first accessibility intelligence.
            </h2>

            <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed">
              VOXPATH brings together multilingual conversational guidance in English, Tamil, and
              Tanglish, live camera obstacle detection, community accessibility maps, and route
              barrier comparisons tailored to your needs.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
            <div className="vox-surface-subtle p-4 flex items-start gap-3">
              <Eye className="text-vox-navy dark:text-amber-300 shrink-0 mt-0.5" size={24} />
              <div>
                <div className="font-bold text-slate-900 dark:text-slate-50">Visual Assist</div>
                <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
                  Spoken guidance, camera hazard alerts, and screen-reader-ready navigation.
                </p>
              </div>
            </div>
            <div className="vox-surface-subtle p-4 flex items-start gap-3">
              <Ear className="text-vox-teal dark:text-teal-300 shrink-0 mt-0.5" size={24} />
              <div>
                <div className="font-bold text-slate-900 dark:text-slate-50">Hearing Assist</div>
                <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
                  High-contrast visual warnings, live captions, transcripts, and haptic alerts.
                </p>
              </div>
            </div>
            <div className="vox-surface-subtle p-4 flex items-start gap-3">
              <Mic className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" size={24} />
              <div>
                <div className="font-bold text-slate-900 dark:text-slate-50">Multilingual VOX AI</div>
                <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
                  Ask naturally in English, Tamil, or Tanglish without complex menus.
                </p>
              </div>
            </div>
            <div className="vox-surface-subtle p-4 flex items-start gap-3">
              <MapPin className="text-indigo-600 dark:text-indigo-300 shrink-0 mt-0.5" size={24} />
              <div>
                <div className="font-bold text-slate-900 dark:text-slate-50">Community GIS Map</div>
                <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
                  See verified obstacles, potholes, ramps, and compare pedestrian paths.
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-amber-300/80 dark:border-amber-500/30 bg-amber-50/90 dark:bg-amber-950/35 p-4 flex items-start gap-3 text-sm text-amber-950 dark:text-amber-200">
            <ShieldCheck className="shrink-0 mt-0.5 text-amber-700 dark:text-amber-400" size={20} />
            <p>
              <strong>Safety Note:</strong> VOXPATH provides supplementary accessibility
              information. Camera detections and community reports cannot guarantee an obstacle-free
              path.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <SoundwaveButton className="flex-1">
              <button
                type="button"
                onClick={() => navigate('/onboarding/profile')}
                className="vox-btn-amber text-base sm:text-lg w-full"
              >
                <span>Select Your Experiences</span>
                <ArrowRight size={22} />
              </button>
            </SoundwaveButton>
            <button
              type="button"
              onClick={() =>
                speak(
                  'Welcome to VOXPATH, your inclusive mobility partner. Press Select Your Experiences to configure Visual Assist or Hearing Assist.'
                )
              }
              className="vox-btn-secondary"
            >
              <Volume2 size={18} />
              <span>Listen to Intro</span>
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}
