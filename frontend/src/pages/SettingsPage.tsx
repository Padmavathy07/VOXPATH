import { useNavigate } from 'react-router-dom';
import { Save, Volume2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useNotifications } from '../contexts/NotificationContext';
import { usePreferences } from '../contexts/PreferencesContext';
import { useGeolocation } from '../hooks/useGeolocation';
import { useSpeechOutput } from '../hooks/useSpeechOutput';
import { AlertIntensity, LanguageCode, TextSize } from '../types';

export function SettingsPage() {
  const { user, logout } = useAuth();
  const { preferences, updatePreferences, resetGuestData } = usePreferences();
  const { notifyMultimodal } = useNotifications();
  const { voices, speak } = useSpeechOutput();
  const { geo, requestLocation } = useGeolocation();
  const navigate = useNavigate();

  return (
    <div className="w-full max-w-4xl space-y-6">
      <div className="vox-card p-6 sm:p-8 space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold">Accessibility & Personalisation Settings</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {user
              ? `Synced to account (${user.email})`
              : 'Saved locally in guest mode. Sign in to sync across devices.'}
          </p>
        </div>

        {/* Experience Modes */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="vox-surface-subtle flex items-center justify-between p-4 cursor-pointer min-h-[56px]">
            <span className="font-bold">Visual Assist Mode</span>
            <input
              type="checkbox"
              checked={preferences.visual_assist}
              onChange={(e) => {
                if (!e.target.checked && !preferences.hearing_assist) return;
                updatePreferences({ visual_assist: e.target.checked });
              }}
              className="h-6 w-6 accent-[#132238] dark:accent-amber-400"
            />
          </label>
          <label className="vox-surface-subtle flex items-center justify-between p-4 cursor-pointer min-h-[56px]">
            <span className="font-bold">Hearing Assist Mode</span>
            <input
              type="checkbox"
              checked={preferences.hearing_assist}
              onChange={(e) => {
                if (!e.target.checked && !preferences.visual_assist) return;
                updatePreferences({ hearing_assist: e.target.checked });
              }}
              className="h-6 w-6 accent-teal-600"
            />
          </label>
        </div>

        {/* Language & Text */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="set-lang" className="block font-bold text-sm mb-1.5">
              Language
            </label>
            <select
              id="set-lang"
              value={preferences.language}
              onChange={(e) => updatePreferences({ language: e.target.value as LanguageCode })}
              className="vox-input w-full"
            >
              <option value="en">English</option>
              <option value="ta">தமிழ் (Tamil)</option>
              <option value="tanglish">Tanglish (Mixed)</option>
            </select>
          </div>
          <div>
            <label htmlFor="set-text-size" className="block font-bold text-sm mb-1.5">
              Text Size
            </label>
            <select
              id="set-text-size"
              value={preferences.text_size}
              onChange={(e) => updatePreferences({ text_size: e.target.value as TextSize })}
              className="vox-input w-full"
            >
              <option value="normal">Normal</option>
              <option value="large">Large</option>
              <option value="xlarge">Extra Large</option>
            </select>
          </div>
        </div>

        {/* Speech Speed & Voice */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="set-speed" className="block font-bold text-sm mb-1.5">
              Speech Speed ({preferences.speech_rate.toFixed(1)}x)
            </label>
            <input
              id="set-speed"
              type="range"
              min="0.6"
              max="1.8"
              step="0.1"
              value={preferences.speech_rate}
              onChange={(e) => updatePreferences({ speech_rate: parseFloat(e.target.value) })}
              className="w-full accent-[#132238] dark:accent-amber-400"
            />
          </div>
          <div>
            <label htmlFor="set-voice" className="block font-bold text-sm mb-1.5">
              Speech Voice
            </label>
            <select
              id="set-voice"
              value={preferences.preferred_voice || ''}
              onChange={(e) => updatePreferences({ preferred_voice: e.target.value || null })}
              className="vox-input w-full"
            >
              <option value="">System Default</option>
              {voices.map((v) => (
                <option key={v.name} value={v.name}>
                  {v.name} ({v.lang})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Display & Notifications */}
        <div className="space-y-2.5">
          <label className="vox-surface-subtle flex items-center justify-between p-4 cursor-pointer min-h-[52px]">
            <span className="font-semibold">High-Contrast Mode</span>
            <input
              type="checkbox"
              checked={preferences.high_contrast}
              onChange={(e) => updatePreferences({ high_contrast: e.target.checked })}
              className="h-5 w-5 accent-[#132238] dark:accent-amber-400"
            />
          </label>
          <label className="vox-surface-subtle flex items-center justify-between p-4 cursor-pointer min-h-[52px]">
            <span className="font-semibold">Audio Spoken Alerts</span>
            <input
              type="checkbox"
              checked={preferences.voice_alerts_enabled}
              onChange={(e) => updatePreferences({ voice_alerts_enabled: e.target.checked })}
              className="h-5 w-5 accent-[#132238] dark:accent-amber-400"
            />
          </label>
          <label className="vox-surface-subtle flex items-center justify-between p-4 cursor-pointer min-h-[52px]">
            <span className="font-semibold">Visual Banner & Caption Alerts</span>
            <input
              type="checkbox"
              checked={preferences.visual_alerts_enabled}
              onChange={(e) => updatePreferences({ visual_alerts_enabled: e.target.checked })}
              className="h-5 w-5 accent-teal-600"
            />
          </label>
          <label className="vox-surface-subtle flex items-center justify-between p-4 cursor-pointer min-h-[52px]">
            <span className="font-semibold">Haptic Vibration Feedback</span>
            <input
              type="checkbox"
              checked={preferences.haptic_enabled}
              onChange={(e) => updatePreferences({ haptic_enabled: e.target.checked })}
              className="h-5 w-5 accent-[#132238] dark:accent-amber-400"
            />
          </label>
        </div>

        <div>
          <label htmlFor="set-intensity" className="block font-bold text-sm mb-1.5">
            Alert Intensity
          </label>
          <select
            id="set-intensity"
            value={preferences.alert_intensity}
            onChange={(e) =>
              updatePreferences({ alert_intensity: e.target.value as AlertIntensity })
            }
            className="vox-input w-full"
          >
            <option value="low">Low (Essential Warnings)</option>
            <option value="medium">Medium (Balanced)</option>
            <option value="high">High (All Nearby Alerts)</option>
          </select>
        </div>

        {/* Permissions Status */}
        <div className="vox-surface-subtle p-4 space-y-2 text-sm">
          <div className="font-bold">Device Permissions</div>
          <div className="flex items-center justify-between">
            <span>Location GPS: {geo.status}</span>
            <button
              type="button"
              onClick={requestLocation}
              className="vox-btn-secondary py-1.5 px-3 text-xs min-h-[38px]"
            >
              Check / Enable GPS
            </button>
          </div>
          <div className="text-xs text-slate-600 dark:text-slate-400">
            Camera & Microphone are requested only when you activate Camera AI or Voice Mic.
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => {
              speak('Settings verified. Voice output is active.');
              notifyMultimodal({
                title: 'Settings Saved',
                message: 'Your accessibility preferences are active.',
                severity: 'success',
              });
            }}
            className="vox-btn-primary"
          >
            <Save size={18} /> Save & Test Preferences
          </button>
          <button
            type="button"
            onClick={() => speak('Testing current voice speed and language settings.')}
            className="vox-btn-secondary"
          >
            <Volume2 size={18} /> Test Voice
          </button>
          {user ? (
            <button
              type="button"
              onClick={async () => {
                await logout();
                navigate('/auth');
              }}
              className="vox-btn-danger ml-auto"
            >
              Sign Out
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                resetGuestData();
                navigate('/onboarding');
              }}
              className="vox-btn-secondary ml-auto"
            >
              Reset Onboarding
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
