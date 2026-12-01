type Listener = (text: string, priority: 'polite' | 'assertive') => void;

const listeners = new Set<Listener>();

export function subscribeLiveAnnouncements(fn: Listener): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function announceToScreenReader(
  message: string,
  priority: 'polite' | 'assertive' = 'polite'
): void {
  listeners.forEach((fn) => fn(message, priority));
}

export function triggerHaptic(pattern: number | number[] = [150, 80, 150]): boolean {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      return navigator.vibrate(pattern);
    } catch {
      return false;
    }
  }
  return false;
}
