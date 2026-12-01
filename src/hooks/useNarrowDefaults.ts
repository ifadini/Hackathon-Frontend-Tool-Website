import { useEffect } from 'react';
import { useStore } from '../state/store';

/** UI-only preference (separate from the design store): has the user ever picked a device? */
const UI_KEY = 'palette-studio:ui';
const NARROW_PX = 600;

function readUi(): { deviceChosen?: boolean } {
  try {
    return JSON.parse(localStorage.getItem(UI_KEY) ?? '{}') ?? {};
  } catch {
    return {};
  }
}

export function markDeviceChosen() {
  try {
    localStorage.setItem(UI_KEY, JSON.stringify({ ...readUi(), deviceChosen: true }));
  } catch {
    /* storage unavailable */
  }
}

/**
 * On first load on a narrow screen, preview the mobile layout instead of a 1280px
 * page shrunk to ~25% — unless the user has ever chosen a device themselves.
 */
export function useNarrowDefaults() {
  useEffect(() => {
    const narrow = window.matchMedia(`(max-width: ${NARROW_PX - 1}px)`).matches; // same test as the CSS
    if (!narrow || readUi().deviceChosen) return;
    const s = useStore.getState();
    if (s.device === 'desktop') s.setDevice('mobile');
  }, []);
}
