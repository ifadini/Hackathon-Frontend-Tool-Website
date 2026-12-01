import { create } from 'zustand';
import type { RoleColors } from '../state/types';

/** Ephemeral UI-only state (never persisted, never in undo history). */
export type RightTab = 'color' | 'palettes' | 'contrast';
export type ToastKind = 'info' | 'success' | 'error';

export interface Toast {
  id: number;
  message: string;
  kind: ToastKind;
}

interface UiState {
  /** Temporary palette preview while hovering a palette card. */
  previewRoles: RoleColors | null;
  setPreviewRoles(r: RoleColors | null): void;
  rightTab: RightTab;
  setRightTab(t: RightTab): void;
  leftOpen: boolean;
  rightOpen: boolean;
  setLeftOpen(v: boolean): void;
  setRightOpen(v: boolean): void;
  notesOpen: boolean;
  setNotesOpen(v: boolean): void;
  exportOpen: boolean;
  setExportOpen(v: boolean): void;
  toasts: Toast[];
  toast(message: string, kind?: ToastKind): void;
  dismissToast(id: number): void;
}

let toastSeq = 0;

export const useUi = create<UiState>((set, get) => ({
  previewRoles: null,
  setPreviewRoles: (previewRoles) => set({ previewRoles }),
  rightTab: 'color',
  setRightTab: (rightTab) => set({ rightTab }),
  leftOpen: false,
  rightOpen: false,
  setLeftOpen: (leftOpen) => set({ leftOpen, rightOpen: leftOpen ? false : get().rightOpen }),
  setRightOpen: (rightOpen) => set({ rightOpen, leftOpen: rightOpen ? false : get().leftOpen }),
  notesOpen: false,
  setNotesOpen: (notesOpen) => set({ notesOpen }),
  exportOpen: false,
  setExportOpen: (exportOpen) => set({ exportOpen }),
  toasts: [],
  toast: (message, kind = 'info') => {
    const id = ++toastSeq;
    set({ toasts: [...get().toasts, { id, message, kind }].slice(-4) });
    window.setTimeout(() => get().dismissToast(id), kind === 'error' ? 5000 : 2800);
  },
  dismissToast: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),
}));

export const toast = (message: string, kind?: ToastKind) => useUi.getState().toast(message, kind);
