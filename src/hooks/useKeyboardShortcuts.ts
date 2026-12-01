import { useEffect } from 'react';
import { useStore } from '../state/store';
import { randomizeWithFeedback } from './actions';

const TEXT_INPUT_TYPES = new Set(['text', 'search', 'url', 'email', 'password', 'tel', 'number', '']);

/** Fields with their own native text undo: text-like inputs, textareas, contenteditable. */
const isTextTarget = (el: EventTarget | null): boolean => {
  if (!(el instanceof HTMLElement)) return false;
  if (el.isContentEditable || el instanceof HTMLTextAreaElement) return true;
  return el instanceof HTMLInputElement && TEXT_INPUT_TYPES.has(el.type);
};

/** Any form control (Space has native meaning on checkboxes, selects, sliders…). */
const isFormControl = (el: EventTarget | null): boolean =>
  el instanceof HTMLElement && (isTextTarget(el) || el instanceof HTMLInputElement || el instanceof HTMLSelectElement);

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
        if (isFormControl(e.target) || isInteractive(e.target) || modalOpen()) return;
        e.preventDefault();
        randomizeWithFeedback();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
