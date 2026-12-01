import React, { createContext, useContext, useEffect, useState } from 'react';
import { apiRequest } from '../services/api';
import { UserPreferences } from '../types';
import { useAuth } from './AuthContext';

const LOCAL_PREFS_KEY = 'voxpath_guest_preferences';
const ONBOARDED_KEY = 'voxpath_onboarded';
const GUEST_SESSION_KEY = 'voxpath_guest_session_id';

export const DEFAULT_PREFERENCES: UserPreferences = {
  visual_assist: true,
  hearing_assist: false,
  language: 'en',
  haptic_enabled: true,
  voice_alerts_enabled: true,
  visual_alerts_enabled: true,
  speech_rate: 1.0,
  preferred_voice: null,
  text_size: 'normal',
  high_contrast: false,
  alert_intensity: 'medium',
  notification_categories: [
    'pothole',
    'construction_materials',
    'road_barrier',
    'blocked_footpath',
    'footpath_obstruction',
    'pedestrian',
    'vehicle',
    'bicycle',
    'stairs',
    'ramp',
    'other',
    'navigation',
  ],
};

function loadGuestPrefs(): UserPreferences {
  try {
    const raw = localStorage.getItem(LOCAL_PREFS_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    return { ...DEFAULT_PREFERENCES, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function getGuestSessionId(): string {
  let id = localStorage.getItem(GUEST_SESSION_KEY);
  if (!id) {
    id = `guest-${Math.random().toString(36).slice(2, 12)}`;
    localStorage.setItem(GUEST_SESSION_KEY, id);
  }
  return id;
}

interface PreferencesContextValue {
  preferences: UserPreferences;
  hasOnboarded: boolean;
  setHasOnboarded: (val: boolean) => void;
  updatePreferences: (patch: Partial<UserPreferences>) => Promise<void>;
  resetGuestData: () => void;
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

export function PreferencesProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [preferences, setPreferences] = useState<UserPreferences>(loadGuestPrefs);
  const [hasOnboarded, setHasOnboardedState] = useState<boolean>(() => {
    return localStorage.getItem(ONBOARDED_KEY) === 'true';
  });

  useEffect(() => {
    if (user) {
      if (user.preferences) {
        setPreferences(user.preferences);
      } else {
        apiRequest<UserPreferences>('/users/preferences')
          .then((prefs) => setPreferences(prefs))
          .catch(() => { });
      }
    } else {
      setPreferences(loadGuestPrefs());
    }
  }, [user]);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('vox-text-large', 'vox-text-xlarge', 'vox-high-contrast');
    if (preferences.text_size === 'large') root.classList.add('vox-text-large');
    if (preferences.text_size === 'xlarge') root.classList.add('vox-text-xlarge');
    if (preferences.high_contrast) root.classList.add('vox-high-contrast');
  }, [preferences.text_size, preferences.high_contrast]);

  const setHasOnboarded = (val: boolean) => {
    localStorage.setItem(ONBOARDED_KEY, val ? 'true' : 'false');
    setHasOnboardedState(val);
  };

  const updatePreferences = async (patch: Partial<UserPreferences>) => {
    const next = { ...preferences, ...patch };
    setPreferences(next);
    localStorage.setItem(LOCAL_PREFS_KEY, JSON.stringify(next));
    if (user) {
      try {
        const saved = await apiRequest<UserPreferences>('/users/preferences', {
          method: 'PUT',
          body: JSON.stringify(next),
        });
        setPreferences(saved);
      } catch {
        // Keep optimistic local copy if offline
      }
    }
  };

  const resetGuestData = () => {
    localStorage.removeItem(LOCAL_PREFS_KEY);
    localStorage.removeItem(ONBOARDED_KEY);
    localStorage.removeItem(GUEST_SESSION_KEY);
    setPreferences(DEFAULT_PREFERENCES);
    setHasOnboardedState(false);
  };

  return (
    <PreferencesContext.Provider
      value={{
        preferences,
        hasOnboarded,
        setHasOnboarded,
        updatePreferences,
        resetGuestData,
      }}
    >
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences(): PreferencesContextValue {
  const ctx = useContext(PreferencesContext);
  if (!ctx) throw new Error('usePreferences must be used inside PreferencesProvider');
  return ctx;
}
