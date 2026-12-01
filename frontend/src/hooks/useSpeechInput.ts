import { useCallback, useRef, useState } from 'react';
import { usePreferences } from '../contexts/PreferencesContext';

interface SpeechInputResult {
  listening: boolean;
  transcribing: boolean;
  transcript: string;
  error: string | null;
  browserSpeechSupported: boolean;
  startListening: (onResult?: (text: string) => void) => Promise<void>;
  stopListening: () => void;
  clearError: () => void;
}

export function useSpeechInput(): SpeechInputResult {
  const { preferences } = usePreferences();
  const [listening, setListening] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [error, setError] = useState<string | null>(null);

  const recognitionRef = useRef<any>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const SpeechRecognitionCtor =
    typeof window !== 'undefined'
      ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
      : null;

  const browserSpeechSupported = Boolean(SpeechRecognitionCtor);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setListening(false);
  }, []);

  const startMediaRecorderFallback = async (onResult?: (text: string) => void) => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setError('Microphone recording is not supported in this browser. Please type your message.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size < 200) return;
        setTranscribing(true);
        try {
          const form = new FormData();
          form.append('file', blob, 'speech.webm');
          form.append('language', preferences.language === 'ta' ? 'ta' : 'en');
          const resp = await fetch('/api/speech/transcribe', { method: 'POST', body: form });
          const data = await resp.json();
          if (data.available && data.text) {
            setTranscript(data.text);
            onResult?.(data.text);
          } else {
            setError(data.message || 'Speech transcription unavailable. Please use text input.');
          }
        } catch {
          setError('Failed to send audio for transcription. Please type your message.');
        } finally {
          setTranscribing(false);
        }
      };

      recorder.start();
      setListening(true);
    } catch {
      setError('Microphone permission denied or unavailable. You can always type instead.');
      setListening(false);
    }
  };

  const startListening = useCallback(
    async (onResult?: (text: string) => void) => {
      setError(null);
      if (SpeechRecognitionCtor) {
        try {
          const rec = new SpeechRecognitionCtor();
          rec.lang = preferences.language === 'ta' ? 'ta-IN' : 'en-IN';
          rec.interimResults = true;
          rec.maxAlternatives = 1;
          recognitionRef.current = rec;

          rec.onstart = () => setListening(true);
          rec.onresult = (event: any) => {
            let finalText = '';
            let interimText = '';
            for (let i = event.resultIndex; i < event.results.length; i++) {
              const part = event.results[i][0].transcript;
              if (event.results[i].isFinal) finalText += part;
              else interimText += part;
            }
            const combined = (finalText || interimText).trim();
            setTranscript(combined);
            if (finalText.trim()) {
              onResult?.(finalText.trim());
            }
          };
          rec.onerror = (ev: any) => {
            setListening(false);
            if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
              setError('Microphone permission was denied. Enable mic access or type below.');
            } else if (ev.error === 'no-speech') {
              setError('No speech detected. Tap retry or type your message.');
            } else {
              setError(`Voice input error (${ev.error}). You can retry or type below.`);
            }
          };
          rec.onend = () => {
            setListening(false);
            recognitionRef.current = null;
          };
          rec.start();
          return;
        } catch {
          // Fall through to MediaRecorder backend adapter
        }
      }

      await startMediaRecorderFallback(onResult);
    },
    [SpeechRecognitionCtor, preferences.language]
  );

  return {
    listening,
    transcribing,
    transcript,
    error,
    browserSpeechSupported,
    startListening,
    stopListening,
    clearError: () => setError(null),
  };
}
