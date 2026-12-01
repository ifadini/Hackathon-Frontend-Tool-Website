import { useEffect } from 'react';
import { useStore } from '../state/store';

const isTextTarget = (el: EventTarget | null): boolean => {
  if (!(el instanceof HTMLElement)) return false;
  if (el.isContentEditable) return true;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
};

const isInteractive = (el: EventTarget | null): boolean =>
  el instanceof HTMLElement && !!el.closest('button, a[href], [role="button"], [role="tab"], [role="slider"], summary');

const modalOpen = () => !!document.querySelector('[role="dialog"][aria-modal="true"], [role="alertdialog"]');

/** Global shortcuts: Space randomize, Ctrl/Cmd+Z undo, Ctrl/Cmd+Shift+Z / Ctrl+Y redo. */
export function useKeyboardShortcuts() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      const text = isTextTarget(e.target);
      const mod = e.ctrlKey || e.metaKey;

      if (mod && !e.altKey) {
        if (text || modalOpen()) return; // keep native text undo inside fields
        const key = e.key.toLowerCase();
        if (key === 'z' && !e.shiftKey) {
          e.preventDefault();
          useStore.getState().undo();
        } else if ((key === 'z' && e.shiftKey) || key === 'y') {
          e.preventDefault();
          useStore.getState().redo();
        }
        return;
      }

      if ((e.key === ' ' || e.code === 'Space') && !e.repeat && !mod && !e.altKey && !e.shiftKey) {
        if (text || isInteractive(e.target) || modalOpen()) return;
        e.preventDefault();
        useStore.getState().randomize();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
