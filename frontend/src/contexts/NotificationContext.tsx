import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { announceToScreenReader, triggerHaptic } from '../accessibility/announcer';
import { usePreferences } from './PreferencesContext';
import { useSpeechOutput } from '../hooks/useSpeechOutput';
import {
  AlertSeverity,
  AlertSource,
  resolveAlertChannels,
  shouldDeliverAlert,
} from '../utils/alertEngine';

export interface ActiveToastAlert {
  id: string;
  title: string;
  message: string;
  severity: AlertSeverity;
  source: AlertSource;
  category?: string;
  timestamp: string;
  channels: {
    visual: boolean;
    voice: boolean;
    vibration: boolean;
  };
}

export interface NotifyMultimodalOptions {
  title: string;
  message: string;
  spokenMessage?: string;
  severity?: AlertSeverity;
  category?: string;
  source?: AlertSource;
  suppressVoice?: boolean;
  channelsOverride?: {
    visual?: boolean;
    voice?: boolean;
    vibration?: boolean;
  };
}

export interface NotifyDeliveryResult {
  delivered: boolean;
  visual: boolean;
  voice: boolean;
  vibration: boolean;
}

interface NotificationContextValue {
  activeAlerts: ActiveToastAlert[];
  recentAlerts: ActiveToastAlert[];
  speechError: string | null;
  speechSupported: boolean;
  vibrationSupported: boolean;
  notifyMultimodal: (opts: NotifyMultimodalOptions) => NotifyDeliveryResult;
  dismissAlert: (id: string) => void;
  clearRecentAlerts: () => void;
  repeatLastSpoken: () => void;
  unlockSpeech: () => void;
}

const NotificationContext = createContext<NotificationContextValue | null>(null);

export function NotificationProvider({ children }: { children: React.ReactNode }) {
  const { preferences } = usePreferences();
  const {
    supported: speechSupported,
    speechError,
    speak,
    replay,
    unlockSpeech,
  } = useSpeechOutput();
  const [activeAlerts, setActiveAlerts] = useState<ActiveToastAlert[]>([]);
  const [recentAlerts, setRecentAlerts] = useState<ActiveToastAlert[]>([]);
  const timersRef = useRef<Record<string, number>>({});

  const vibrationSupported =
    typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';

  const dismissAlert = useCallback((id: string) => {
    if (timersRef.current[id]) {
      window.clearTimeout(timersRef.current[id]);
      delete timersRef.current[id];
    }
    setActiveAlerts((prev) => prev.filter((a) => a.id !== id));
  }, []);

  const clearRecentAlerts = useCallback(() => {
    setRecentAlerts([]);
  }, []);

  useEffect(() => {
    return () => {
      Object.values(timersRef.current).forEach((t) => window.clearTimeout(t));
      timersRef.current = {};
    };
  }, []);

  const notifyMultimodal = useCallback(
    ({
      title,
      message,
      spokenMessage,
      severity = 'info',
      category,
      source = 'system',
      suppressVoice = false,
      channelsOverride,
    }: NotifyMultimodalOptions): NotifyDeliveryResult => {
      const allowed = shouldDeliverAlert(
        category,
        severity,
        source,
        preferences.notification_categories
      );
      if (!allowed) {
        return { delivered: false, visual: false, voice: false, vibration: false };
      }

      const plan = resolveAlertChannels(
        preferences,
        severity,
        suppressVoice,
        channelsOverride
      );

      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

      // Always announce to ARIA live region for screen readers
      announceToScreenReader(`${title}. ${message}`, plan.ariaPriority);

      // Spoken audio alert
      let voiceDispatched = false;
      if (plan.voice) {
        voiceDispatched = speak(spokenMessage || `${title}. ${message}`);
      }

      // Haptic alert (supplemental only; never sole channel for critical warnings)
      let vibrationDispatched = false;
      if (plan.vibration) {
        if (severity === 'critical') {
          vibrationDispatched = triggerHaptic([240, 100, 240, 100, 240]);
        } else if (severity === 'warning') {
          vibrationDispatched = triggerHaptic([180, 90, 180]);
        } else {
          vibrationDispatched = triggerHaptic(100);
        }
      }

      const alertObj: ActiveToastAlert = {
        id,
        title,
        message,
        severity,
        source,
        category,
        timestamp: new Date().toLocaleTimeString(),
        channels: {
          visual: plan.visual,
          voice: voiceDispatched,
          vibration: vibrationDispatched,
        },
      };

      setRecentAlerts((prev) => [alertObj, ...prev].slice(0, 25));

      // Visual alert toast
      if (plan.visual) {
        setActiveAlerts((prev) => [alertObj, ...prev].slice(0, 3));
        const durationMs = severity === 'critical' ? 12000 : 7000;
        timersRef.current[id] = window.setTimeout(() => {
          delete timersRef.current[id];
          setActiveAlerts((prev) => prev.filter((a) => a.id !== id));
        }, durationMs);
      }

      return {
        delivered: true,
        visual: plan.visual,
        voice: voiceDispatched,
        vibration: vibrationDispatched,
      };
    },
    [preferences, speak]
  );

  return (
    <NotificationContext.Provider
      value={{
        activeAlerts,
        recentAlerts,
        speechError,
        speechSupported,
        vibrationSupported,
        notifyMultimodal,
        dismissAlert,
        clearRecentAlerts,
        repeatLastSpoken: replay,
        unlockSpeech,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications(): NotificationContextValue {
  const ctx = useContext(NotificationContext);
  if (!ctx) throw new Error('useNotifications must be used inside NotificationProvider');
  return ctx;
}
