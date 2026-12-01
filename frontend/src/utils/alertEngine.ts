import type { UserPreferences } from '../types';

export type AlertSeverity = 'info' | 'warning' | 'critical' | 'success';
export type AlertSource = 'vision' | 'navigation' | 'system' | 'test';

export interface AlertChannelPlan {
  visual: boolean;
  voice: boolean;
  vibration: boolean;
  ariaPriority: 'polite' | 'assertive';
}

export function shouldDeliverAlert(
  category: string | undefined,
  severity: AlertSeverity,
  source: AlertSource,
  allowedCategories: string[]
): boolean {
  // Real-time vision, navigation, test, and critical alerts must never be dropped by category preferences
  if (
    source === 'vision' ||
    source === 'navigation' ||
    source === 'test' ||
    severity === 'critical'
  ) {
    return true;
  }
  if (!category || allowedCategories.length === 0) {
    return true;
  }
  return allowedCategories.includes(category);
}

export function resolveAlertChannels(
  preferences: Pick<
    UserPreferences,
    | 'visual_assist'
    | 'hearing_assist'
    | 'voice_alerts_enabled'
    | 'visual_alerts_enabled'
    | 'haptic_enabled'
  >,
  severity: AlertSeverity,
  suppressVoice = false,
  channelsOverride?: {
    visual?: boolean;
    voice?: boolean;
    vibration?: boolean;
  }
): AlertChannelPlan {
  const defaultVisual =
    preferences.hearing_assist ||
    preferences.visual_alerts_enabled ||
    severity === 'critical';

  // Honor explicit voice_alerts_enabled regardless of visual_assist toggle
  const defaultVoice = !suppressVoice && preferences.voice_alerts_enabled;

  const defaultVibration = preferences.haptic_enabled;

  return {
    visual: channelsOverride?.visual ?? defaultVisual,
    voice: channelsOverride?.voice ?? defaultVoice,
    vibration: channelsOverride?.vibration ?? defaultVibration,
    ariaPriority:
      severity === 'critical' || severity === 'warning' ? 'assertive' : 'polite',
  };
}

export function shouldTriggerCooldownAlert(
  lastAlertByKey: Record<string, number>,
  key: string,
  nowMs: number,
  cooldownMs: number,
  forceImmediate = false
): boolean {
  if (forceImmediate) {
    lastAlertByKey[key] = nowMs;
    return true;
  }
  const lastAt = lastAlertByKey[key] ?? 0;
  if (nowMs - lastAt >= cooldownMs) {
    lastAlertByKey[key] = nowMs;
    return true;
  }
  return false;
}

