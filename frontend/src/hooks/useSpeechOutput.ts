import { useCallback, useEffect, useRef, useState } from 'react';
import { usePreferences } from '../contexts/PreferencesContext';

export function useSpeechOutput() {
  const { preferences } = usePreferences();
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [lastSpoken, setLastSpoken] = useState<string>('');
  const [speechError, setSpeechError] = useState<string | null>(null);

  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const speakTimerRef = useRef<number | null>(null);
  const speakSeqRef = useRef<number>(0);
  const unlockedRef = useRef<boolean>(false);

  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  useEffect(() => {
    if (!supported) return;
    const loadVoices = () => {
      const list = window.speechSynthesis.getVoices();
      if (list.length > 0) setVoices(list);
    };
    loadVoices();
    window.speechSynthesis.addEventListener('voiceschanged', loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', loadVoices);
      if (speakTimerRef.current !== null) {
        window.clearTimeout(speakTimerRef.current);
      }
    };
  }, [supported]);

  const unlockSpeech = useCallback(() => {
    if (!supported || unlockedRef.current) return;
    try {
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }
      const primer = new SpeechSynthesisUtterance(' ');
      primer.volume = 0;
      primer.rate = 1;
      primer.onend = () => {
        unlockedRef.current = true;
      };
      primer.onerror = () => {
        // Ignore primer errors if browser still restricts until next tap
      };
      window.speechSynthesis.speak(primer);
      unlockedRef.current = true;
    } catch {
      // Ignore unsupported primer error
    }
  }, [supported]);

  const stop = useCallback(() => {
    if (!supported) return;
    speakSeqRef.current += 1;
    if (speakTimerRef.current !== null) {
      window.clearTimeout(speakTimerRef.current);
      speakTimerRef.current = null;
    }
    window.speechSynthesis.cancel();
    utteranceRef.current = null;
    setIsSpeaking(false);
  }, [supported]);

  const speak = useCallback(
    (text: string, langOverride?: string): boolean => {
      const clean = text.trim();
      if (!clean) return false;
      setLastSpoken(clean);
      setSpeechError(null);
      if (!supported) {
        setSpeechError('Browser SpeechSynthesis is not supported.');
        return false;
      }

      const seq = ++speakSeqRef.current;
      if (speakTimerRef.current !== null) {
        window.clearTimeout(speakTimerRef.current);
        speakTimerRef.current = null;
      }

      const dispatchUtterance = () => {
        if (seq !== speakSeqRef.current) return;
        try {
          if (window.speechSynthesis.paused) {
            window.speechSynthesis.resume();
          }

          const utterance = new SpeechSynthesisUtterance(clean);
          const lang = langOverride || preferences.language;
          const availableVoices =
            voices.length > 0 ? voices : window.speechSynthesis.getVoices();

          if (lang === 'ta') {
            const taVoice = availableVoices.find((v) =>
              v.lang.toLowerCase().startsWith('ta')
            );
            if (taVoice) {
              utterance.voice = taVoice;
              utterance.lang = taVoice.lang;
            } else {
              // Fallback to English voice if OS has no Tamil TTS voice installed
              const enVoice = availableVoices.find((v) =>
                v.lang.toLowerCase().startsWith('en')
              );
              if (enVoice) utterance.voice = enVoice;
              utterance.lang = 'en-IN';
            }
          } else {
            utterance.lang = 'en-IN';
          }

          if (preferences.preferred_voice) {
            const chosen = availableVoices.find(
              (v) => v.name === preferences.preferred_voice
            );
            if (chosen) {
              utterance.voice = chosen;
              utterance.lang = chosen.lang;
            }
          }

          utterance.rate = Math.max(0.5, Math.min(2.0, preferences.speech_rate || 1.0));
          utterance.volume = 1;

          // Retain utterance in ref so Chromium GC cannot drop callbacks mid-speech
          utteranceRef.current = utterance;

          utterance.onstart = () => {
            if (seq === speakSeqRef.current) setIsSpeaking(true);
          };
          utterance.onend = () => {
            if (seq === speakSeqRef.current) {
              utteranceRef.current = null;
              setIsSpeaking(false);
            }
          };
          utterance.onerror = (ev) => {
            if (seq === speakSeqRef.current) {
              utteranceRef.current = null;
              setIsSpeaking(false);
              if (ev.error && ev.error !== 'interrupted' && ev.error !== 'canceled') {
                setSpeechError(
                  ev.error === 'not-allowed'
                    ? 'Browser blocked automatic voice playback until you interact with the page.'
                    : `Speech output error (${ev.error}).`
                );
              }
            }
          };

          window.speechSynthesis.speak(utterance);
        } catch {
          setIsSpeaking(false);
          setSpeechError('Failed to start browser speech synthesis.');
        }
      };

      // Chrome/Edge silently drops speak() when called synchronously right after cancel()
      if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
        window.speechSynthesis.cancel();
        speakTimerRef.current = window.setTimeout(dispatchUtterance, 60);
      } else {
        dispatchUtterance();
      }
      return true;
    },
    [
      supported,
      preferences.language,
      preferences.speech_rate,
      preferences.preferred_voice,
      voices,
    ]
  );

  const replay = useCallback(() => {
    if (lastSpoken) speak(lastSpoken);
  }, [lastSpoken, speak]);

  return {
    supported,
    voices,
    isSpeaking,
    lastSpoken,
    speechError,
    unlockSpeech,
    speak,
    stop,
    replay,
  };
}
