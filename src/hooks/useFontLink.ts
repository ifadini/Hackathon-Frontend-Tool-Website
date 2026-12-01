import { useEffect } from 'react';
import type { FontPair } from '../state/types';
import { googleFontsHref } from '../data/fonts';

/** Inject the Google Fonts stylesheet for a pair once (kept in <head> for instant switching back). */
export function useFontLink(pair: FontPair | undefined) {
  useEffect(() => {
    if (!pair) return;
    const href = googleFontsHref(pair);
    if (!href) return;
    const id = `ps-font-${pair.id}`;
    if (document.getElementById(id)) return;
    const link = document.createElement('link');
    link.id = id;
    link.rel = 'stylesheet';
    link.href = href;
    document.head.appendChild(link);
  }, [pair]);
}
