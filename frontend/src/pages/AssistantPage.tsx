import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { SoundwaveButton } from '../components/SoundwaveButton';
import { getGuestSessionId, usePreferences } from '../contexts/PreferencesContext';
import { useGeolocation } from '../hooks/useGeolocation';
import { useSpeechInput } from '../hooks/useSpeechInput';
import { useSpeechOutput } from '../hooks/useSpeechOutput';
import { apiRequest } from '../services/api';
import { ChatResponse, LanguageCode } from '../types';

interface ChatBubble {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  spokenText?: string;
  detectedLang?: string;
  intent?: string;
  suggestedAction?: string | null;
  followUp?: string | null;
  serviceStatus?: string;
}

const ACTION_ROUTE_MAP: Record<string, { path: string; label: string }> = {
  open_camera: { path: '/camera', label: 'Open Camera Obstacle AI' },
  open_map: { path: '/map', label: 'Open Accessibility Map' },
  open_report: { path: '/reports/new', label: 'Report an Obstacle' },
  open_routes: { path: '/routes', label: 'Compare Accessible Routes' },
  open_settings: { path: '/settings', label: 'Open Accessibility Settings' },
};

export function AssistantPage() {
  const { preferences, updatePreferences } = usePreferences();
  const { geo } = useGeolocation();
  const { speak, stop, replay, isSpeaking, unlockSpeech } = useSpeechOutput();
  const {
    listening,
    transcribing,
    transcript,
    error: speechError,
    startListening,
    stopListening,
    clearError,
  } = useSpeechInput();

  const [input, setInput] = useState('');
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatBubble[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text:
        preferences.language === 'tanglish'
          ? 'Vanakkam! Naan VOX AI. Ungalukku munnadi enna obstacle irukku, illai alternative route venumna sollunga.'
          : preferences.language === 'ta'
            ? 'வணக்கம்! நான் VOX AI. அருகிலுள்ள தடைகள், வழித்தடம் அல்லது புகார் அளிக்க கேளுங்கள்.'
            : 'Hello! I am VOX AI. Ask about nearby obstacles, report a barrier, compare routes, or ask in Tamil or Tanglish.',
    },
  ]);
  const navigate = useNavigate();

  const sendMessage = async (textToSend: string) => {
    const clean = textToSend.trim();
    if (!clean || sending) return;
    unlockSpeech();
    setApiError(null);
    setInput('');
    setMessages((prev) => [...prev, { id: `u-${Date.now()}`, role: 'user', text: clean }]);
    setSending(true);
    try {
      const res = await apiRequest<ChatResponse>('/ai/chat', {
        method: 'POST',
        body: JSON.stringify({
          message: clean,
          conversation_id: conversationId,
          guest_session_id: getGuestSessionId(),
          preferred_language: preferences.language,
          latitude: geo.latitude,
          longitude: geo.longitude,
          visual_assist: preferences.visual_assist,
          hearing_assist: preferences.hearing_assist,
        }),
      });
      setConversationId(res.conversation_id);

      if (res.suggested_next_action === 'switch_language_ta') {
        updatePreferences({ language: 'ta' });
      } else if (res.suggested_next_action === 'switch_language_tanglish') {
        updatePreferences({ language: 'tanglish' });
      } else if (res.suggested_next_action === 'switch_language_en') {
        updatePreferences({ language: 'en' });
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: res.display_text,
          spokenText: res.spoken_text,
          detectedLang: res.detected_language,
          intent: res.intent,
          suggestedAction: res.suggested_next_action,
          followUp: res.follow_up_question,
          serviceStatus: res.service_status,
        },
      ]);

      if (preferences.visual_assist && preferences.voice_alerts_enabled) {
        speak(res.spoken_text, res.detected_language);
      }
    } catch (err: any) {
      setApiError(err?.message || 'Unable to reach VOX AI right now.');
    } finally {
      setSending(false);
    }
  };

  const handleMicToggle = () => {
    unlockSpeech();
    if (listening) {
      stopListening();
    } else {
      startListening((finalText) => {
        sendMessage(finalText);
      });
    }
  };

  return (
    <div className="flex flex-col gap-4 min-h-[calc(100dvh-9rem)]">
      {/* Header Card */}
      <div className="vox-card p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">VOX AI Assistant</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Speak or type naturally in English, Tamil, or Tanglish.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Assistant language"
            value={preferences.language}
            onChange={(e) => updatePreferences({ language: e.target.value as LanguageCode })}
            className="vox-input py-2 text-sm font-semibold"
          >
            <option value="en">English</option>
            <option value="ta">தமிழ் (Tamil)</option>
            <option value="tanglish">Tanglish</option>
          </select>
          {isSpeaking ? (
            <button type="button" onClick={stop} className="vox-btn-danger py-2 px-3.5 text-sm">
              <VolumeX size={18} />
              <span>Stop Voice</span>
            </button>
          ) : (
            <button type="button" onClick={replay} className="vox-btn-secondary py-2 px-3.5 text-sm">
              <Volume2 size={18} />
              <span>Replay</span>
            </button>
          )}
        </div>
      </div>

      {/* Quick Example Prompt Chips */}
      <div className="flex flex-wrap gap-2">
        {[
          'Enakku munnadi enna irukku?',
          'Alternative route irukka?',
          'Report a broken footpath near me',
          'Show nearby accessible ramps',
        ].map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => sendMessage(q)}
            className="rounded-full border border-slate-200/90 dark:border-white/15 bg-white/85 dark:bg-[#1B2230]/85 px-4 py-2 text-sm font-medium text-slate-800 dark:text-slate-200 hover:bg-amber-50 dark:hover:bg-white/10 transition-colors min-h-[40px]"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Full-Height Transcript Canvas */}
      <div
        className="vox-card flex-1 p-5 space-y-4 min-h-[300px] max-h-[58dvh] overflow-y-auto"
        role="log"
        aria-label="VOX AI conversation transcript"
      >
        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
          >
            <div
              className={`max-w-[90%] sm:max-w-[78%] rounded-2xl px-4 py-3.5 space-y-2 ${
                m.role === 'user'
                  ? 'bg-[#132238] text-white dark:bg-amber-400 dark:text-slate-950'
                  : 'vox-surface-subtle'
              }`}
            >
              <div className="text-xs font-bold uppercase opacity-75">
                {m.role === 'user' ? 'You' : 'VOX AI'}
                {m.intent ? ` • ${m.intent.replace(/_/g, ' ')}` : ''}
                {m.detectedLang ? ` • ${m.detectedLang}` : ''}
              </div>
              <p className="text-base leading-relaxed whitespace-pre-wrap">{m.text}</p>
              {m.followUp && (
                <p className="text-sm font-semibold text-teal-700 dark:text-teal-300">
                  Follow-up: {m.followUp}
                </p>
              )}
              {m.serviceStatus && m.serviceStatus !== 'ok' && (
                <div className="rounded-xl bg-amber-100/90 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-700 px-3 py-1.5 text-xs text-amber-950 dark:text-amber-100">
                  Groq status: <strong>{m.serviceStatus}</strong>. Configure <code>GROQ_API_KEY</code> in{' '}
                  <code>backend/.env</code> for full LLM responses.
                </div>
              )}
              <div className="flex flex-wrap gap-2 pt-1">
                {m.spokenText && (
                  <button
                    type="button"
                    onClick={() => {
                      unlockSpeech();
                      speak(m.spokenText!, m.detectedLang);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-white dark:bg-white/10 border border-slate-200 dark:border-white/15 px-2.5 py-1.5 text-xs font-bold text-slate-900 dark:text-slate-100"
                  >
                    <Volume2 size={14} /> Read Aloud
                  </button>
                )}
                {m.suggestedAction && ACTION_ROUTE_MAP[m.suggestedAction] && (
                  <button
                    type="button"
                    onClick={() => navigate(ACTION_ROUTE_MAP[m.suggestedAction!].path)}
                    className="inline-flex items-center gap-1 rounded-lg bg-teal-600 hover:bg-teal-700 px-3 py-1.5 text-xs font-bold text-white"
                  >
                    <span>{ACTION_ROUTE_MAP[m.suggestedAction].label}</span>
                    <ArrowRight size={14} />
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
        {sending && (
          <div className="text-sm font-semibold text-slate-600 dark:text-slate-400">
            VOX AI is thinking...
          </div>
        )}
      </div>

      {/* Speech / API Errors */}
      {(speechError || apiError) && (
        <div
          role="alert"
          className="rounded-xl border border-red-300 dark:border-red-700 bg-red-50 dark:bg-red-950/60 p-3 text-sm text-red-900 dark:text-red-100 flex items-center justify-between gap-2"
        >
          <span className="flex items-center gap-2">
            <AlertCircle size={18} />
            {speechError || apiError}
          </span>
          {speechError && (
            <button
              type="button"
              onClick={() => {
                clearError();
                handleMicToggle();
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-white dark:bg-white/10 px-2.5 py-1 font-bold text-xs border border-red-300 dark:border-red-700"
            >
              <RotateCcw size={14} /> Retry
            </button>
          )}
        </div>
      )}

      {/* Centered Pulsing Voice Orb & Input Dock */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage(input);
        }}
        className="vox-card p-3.5 flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
      >
        <div className="flex justify-center">
          <SoundwaveButton active={listening || isSpeaking}>
            <button
              type="button"
              onClick={handleMicToggle}
              aria-label={listening ? 'Stop voice recording' : 'Start voice recording'}
              className={`flex items-center justify-center gap-2 rounded-2xl px-6 py-3.5 font-extrabold min-h-[52px] transition-colors ${
                listening
                  ? 'bg-red-600 text-white hover:bg-red-700'
                  : 'bg-amber-400 text-slate-950 hover:bg-amber-300'
              }`}
            >
              {listening ? <MicOff size={22} /> : <Mic size={22} />}
              <span>{listening ? 'Stop Mic' : transcribing ? 'Transcribing...' : 'Speak'}</span>
            </button>
          </SoundwaveButton>
        </div>

        <input
          type="text"
          value={listening && transcript ? transcript : input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Type your message in English, Tamil, or Tanglish..."
          aria-label="Message VOX AI"
          className="vox-input flex-1 text-base min-h-[52px]"
        />

        <button
          type="submit"
          disabled={sending || !input.trim()}
          className="vox-btn-primary min-h-[52px]"
        >
          <Send size={20} />
          <span>Send</span>
        </button>
      </form>
    </div>
  );
}
