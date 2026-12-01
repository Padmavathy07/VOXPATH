import { useEffect, useState } from 'react';
import { Bell, Check, Eye, Smartphone, Trash2, Volume2 } from 'lucide-react';
import { useNotifications } from '../contexts/NotificationContext';
import { usePreferences } from '../contexts/PreferencesContext';
import { useSpeechOutput } from '../hooks/useSpeechOutput';
import { apiRequest } from '../services/api';
import { AppNotification } from '../types';

export function NotificationsPage() {
  const { preferences } = usePreferences();
  const {
    recentAlerts,
    speechError,
    speechSupported,
    vibrationSupported,
    notifyMultimodal,
    clearRecentAlerts,
    unlockSpeech,
  } = useNotifications();
  const { speak } = useSpeechOutput();
  const [items, setItems] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [testFeedback, setTestFeedback] = useState<string | null>(null);

  const load = () => {
    setLoading(true);
    apiRequest<AppNotification[]>('/notifications')
      .then(setItems)
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const markRead = async (id: string) => {
    const updated = await apiRequest<AppNotification>(`/notifications/${id}/read`, {
      method: 'PATCH',
    }).catch(() => null);
    if (updated) {
      setItems((prev) => prev.map((n) => (n.id === id ? updated : n)));
    }
  };

  const triggerChannelTest = (mode: 'voice' | 'visual' | 'vibration' | 'all') => {
    unlockSpeech();
    if (mode === 'voice') {
      const res = notifyMultimodal({
        title: 'VOICE ALERT TEST',
        message: 'Testing spoken text-to-speech alert output.',
        spokenMessage: 'VOXPATH voice alert test. Audio alerts are active.',
        severity: 'info',
        source: 'test',
        channelsOverride: { visual: false, voice: true, vibration: false },
      });
      setTestFeedback(
        res.voice
          ? 'Voice alert dispatched to browser SpeechSynthesis.'
          : 'SpeechSynthesis unavailable in this browser.'
      );
      return;
    }

    if (mode === 'visual') {
      notifyMultimodal({
        title: 'VISUAL ALERT TEST',
        message: 'High-visibility visual banner alert is working.',
        severity: 'warning',
        source: 'test',
        channelsOverride: { visual: true, voice: false, vibration: false },
      });
      setTestFeedback('Visual banner alert triggered at top of screen.');
      return;
    }

    if (mode === 'vibration') {
      const res = notifyMultimodal({
        title: 'VIBRATION ALERT TEST',
        message: vibrationSupported
          ? 'Triggered browser haptic vibration pulse.'
          : 'Vibration API is unsupported on this device/browser.',
        severity: 'warning',
        source: 'test',
        channelsOverride: { visual: false, voice: false, vibration: true },
      });
      setTestFeedback(
        res.vibration
          ? 'Haptic vibration dispatched via navigator.vibrate().'
          : 'navigator.vibrate() returned false or is unsupported on this browser/device.'
      );
      return;
    }

    const res = notifyMultimodal({
      title: 'TEST ACCESSIBILITY ALERT',
      message: 'Multimodal warning: visual, voice, and haptic channels checked.',
      spokenMessage: 'Test alert from VOXPATH. Visual, voice, and vibration channels checked.',
      severity: 'warning',
      source: 'test',
    });
    setTestFeedback(
      `Dispatched — Visual: ${res.visual ? 'Yes' : 'Off'}, Voice: ${
        res.voice ? 'Yes' : 'Off'
      }, Vibration: ${res.vibration ? 'Triggered' : 'Unsupported/Off'}.`
    );
  };

  return (
    <div className="w-full space-y-5">
      <div className="vox-card p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold flex items-center gap-2">
              <Bell size={24} />
              <span>Multimodal Alerts & Notifications</span>
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Active modes:{' '}
              {preferences.visual_assist && 'Visual Assist (Spoken + Screen Reader)'}
              {preferences.visual_assist && preferences.hearing_assist && ' + '}
              {preferences.hearing_assist && 'Hearing Assist (Visual Banners + Captions + Vibration)'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Voice Alerts: <strong>{preferences.voice_alerts_enabled ? 'On' : 'Off'}</strong> •
              Visual Alerts: <strong>{preferences.visual_alerts_enabled ? 'On' : 'Off'}</strong> •
              Haptic: <strong>{preferences.haptic_enabled ? 'On' : 'Off'}</strong> (
              {speechSupported ? 'TTS Supported' : 'TTS Unsupported'} •{' '}
              {vibrationSupported ? 'Vibrate API Supported' : 'Vibrate API Unsupported'})
            </p>
          </div>
          <button
            type="button"
            onClick={() => triggerChannelTest('all')}
            className="vox-btn-amber text-sm"
          >
            Test Multimodal Alert
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => triggerChannelTest('voice')}
            className="vox-btn-secondary py-2 px-3.5 text-xs min-h-[42px]"
          >
            <Volume2 size={15} /> Test Voice
          </button>
          <button
            type="button"
            onClick={() => triggerChannelTest('visual')}
            className="vox-btn-secondary py-2 px-3.5 text-xs min-h-[42px]"
          >
            <Eye size={15} /> Test Visual
          </button>
          <button
            type="button"
            onClick={() => triggerChannelTest('vibration')}
            className="vox-btn-secondary py-2 px-3.5 text-xs min-h-[42px]"
          >
            <Smartphone size={15} /> Test Vibration
          </button>
        </div>

        {testFeedback && (
          <div className="vox-surface-subtle px-3.5 py-2.5 text-xs font-semibold">
            {testFeedback}
          </div>
        )}
        {speechError && (
          <div
            role="alert"
            className="rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-700 px-3.5 py-2 text-xs font-semibold text-amber-950 dark:text-amber-100"
          >
            {speechError}
          </div>
        )}
      </div>

      {/* Live Session Alerts (Vision, Navigation, Tests) */}
      <section className="vox-card p-6 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-extrabold">Recent Live Alerts ({recentAlerts.length})</h2>
          {recentAlerts.length > 0 && (
            <button
              type="button"
              onClick={clearRecentAlerts}
              className="inline-flex items-center gap-1 text-xs font-bold text-slate-600 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400"
            >
              <Trash2 size={14} /> Clear Session Alerts
            </button>
          )}
        </div>

        {recentAlerts.length === 0 ? (
          <p className="text-sm text-slate-600 dark:text-slate-400">
            No live alerts triggered in this session yet. Camera detections, navigation cues, and
            test alerts appear here immediately.
          </p>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {recentAlerts.map((a) => (
              <div
                key={a.id}
                className="vox-surface-subtle p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
              >
                <div className="space-y-1">
                  <div className="font-bold text-sm">
                    {a.title}{' '}
                    <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                      • {a.source} • {a.timestamp}
                    </span>
                  </div>
                  <p className="text-sm text-slate-600 dark:text-slate-300">{a.message}</p>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Channels: {a.channels.visual ? 'Visual ' : ''}
                    {a.channels.voice ? 'Voice ' : ''}
                    {a.channels.vibration ? 'Vibration' : ''}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    unlockSpeech();
                    speak(`${a.title}. ${a.message}`);
                  }}
                  className="vox-btn-secondary py-1.5 px-3 text-xs shrink-0 min-h-[38px]"
                >
                  <Volume2 size={14} /> Speak
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Persisted Account / System Notifications */}
      <section className="space-y-3">
        <h2 className="text-lg font-extrabold px-1">Saved Account Notifications</h2>
        {loading ? (
          <div className="vox-card p-6">Loading notifications...</div>
        ) : items.length === 0 ? (
          <div className="vox-card p-6 text-slate-600 dark:text-slate-400">
            No saved account notifications yet.
          </div>
        ) : (
          <div className="space-y-3">
            {items.map((n) => (
              <div
                key={n.id}
                className={`vox-card p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${
                  n.is_read ? 'opacity-75' : 'border-l-4 border-l-amber-400'
                }`}
              >
                <div className="space-y-1">
                  <div className="font-bold text-lg">{n.title}</div>
                  <p className="text-sm text-slate-600 dark:text-slate-300">{n.message}</p>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {new Date(n.created_at).toLocaleString()}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      unlockSpeech();
                      speak(n.spoken_message || `${n.title}. ${n.message}`);
                    }}
                    className="vox-btn-secondary py-2 px-3 text-xs min-h-[40px]"
                  >
                    <Volume2 size={16} /> Speak
                  </button>
                  {!n.is_read && (
                    <button
                      type="button"
                      onClick={() => markRead(n.id)}
                      className="vox-btn-teal py-2 px-3 text-xs min-h-[40px]"
                    >
                      <Check size={16} /> Mark Read
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
