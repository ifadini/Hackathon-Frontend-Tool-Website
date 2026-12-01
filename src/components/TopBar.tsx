import { useEffect, useId, useRef, useState } from 'react';
import {
  Download,
  FolderOpen,
  ListTree,
  Monitor,
  Moon,
  MoreHorizontal,
  Redo2,
  RotateCcw,
  Save,
  Shuffle,
  SlidersHorizontal,
  Smartphone,
  Sun,
  Tablet,
  Undo2,
} from 'lucide-react';
import { useStore } from '../state/store';
import type { ColorBlindSim, Device, Harmony } from '../state/types';
import { useUi, toast } from '../hooks/useUi';
import { loadSessionFile, randomizeWithFeedback, saveSessionFile } from '../hooks/actions';
import { markDeviceChosen } from '../hooks/useNarrowDefaults';
import { ConfirmDialog } from './ConfirmDialog';
import { Modal } from './Modal';

const HARMONIES: { value: Harmony; label: string }[] = [
  { value: 'random', label: 'Random' },
  { value: 'monochromatic', label: 'Monochromatic' },
  { value: 'analogous', label: 'Analogous' },
  { value: 'complementary', label: 'Complementary' },
  { value: 'triadic', label: 'Triadic' },
  { value: 'split-complementary', label: 'Split-complementary' },
];

const DEVICES: { value: Device; label: string; Icon: typeof Monitor }[] = [
  { value: 'desktop', label: 'Desktop (1280px)', Icon: Monitor },
  { value: 'tablet', label: 'Tablet (768px)', Icon: Tablet },
  { value: 'mobile', label: 'Mobile (375px)', Icon: Smartphone },
];

const SIMS: { value: ColorBlindSim; label: string }[] = [
  { value: 'none', label: 'Normal vision' },
  { value: 'protanopia', label: 'Protanopia' },
  { value: 'deuteranopia', label: 'Deuteranopia' },
  { value: 'tritanopia', label: 'Tritanopia' },
];

function HarmonySelect({ id }: { id: string }) {
  const harmony = useStore((s) => s.harmony);
  const setHarmony = useStore((s) => s.setHarmony);
  return (
    <>
      <label className="sr-only" htmlFor={id}>
        Harmony
      </label>
      <select id={id} className="select" value={harmony} onChange={(e) => setHarmony(e.target.value as Harmony)} title="Colour harmony used by Random">
        {HARMONIES.map((h) => (
          <option key={h.value} value={h.value}>
            {h.label}
          </option>
        ))}
      </select>
    </>
  );
}

function SimSelect({ id }: { id: string }) {
  const sim = useStore((s) => s.colorBlindSim);
  const setSim = useStore((s) => s.setColorBlindSim);
  return (
    <>
      <label className="sr-only" htmlFor={id}>
        Colour-blindness simulation
      </label>
      <select id={id} className="select" value={sim} onChange={(e) => setSim(e.target.value as ColorBlindSim)} title="Colour-blindness simulation">
        {SIMS.map((s) => (
          <option key={s.value} value={s.value}>
            {s.label}
          </option>
        ))}
      </select>
    </>
  );
}

interface SessionActions {
  onSave(): void;
  onLoad(): void;
  onReset(): void;
}

/** Below 600px: harmony, colour-blindness and session actions live in this popover. */
function OverflowMenu({ onSave, onLoad, onReset }: SessionActions) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const hId = useId();
  const sId = useId();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
        btnRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const run = (fn: () => void) => () => {
    setOpen(false);
    fn();
  };

  return (
    <div className="overflow only-xs" ref={ref}>
      <button
        ref={btnRef}
        type="button"
        className="icon-btn"
        aria-label="More options"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen(!open)}
      >
        <MoreHorizontal size={18} />
      </button>
      {open && (
        <div className="overflow-panel" id={panelId}>
          <div className="field">
            <span className="section-label">Random harmony</span>
            <HarmonySelect id={hId} />
          </div>
          <div className="field">
            <span className="section-label">Vision simulation</span>
            <SimSelect id={sId} />
          </div>
          <div className="overflow-actions">
            <button type="button" className="menu-item" onClick={run(onSave)}>
              <Save size={16} /> Save session
            </button>
            <button type="button" className="menu-item" onClick={run(onLoad)}>
              <FolderOpen size={16} /> Load session…
            </button>
            <button type="button" className="menu-item" onClick={run(onReset)}>
              <RotateCcw size={16} /> Reset…
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function TopBar() {
  const projectName = useStore((s) => s.projectName);
  const setProjectName = useStore((s) => s.setProjectName);
  const canUndo = useStore((s) => s.past.length > 0);
  const canRedo = useStore((s) => s.future.length > 0);
  const undo = useStore((s) => s.undo);
  const redo = useStore((s) => s.redo);
  const mode = useStore((s) => s.mode);
  const setMode = useStore((s) => s.setMode);
  const device = useStore((s) => s.device);
  const setDevice = useStore((s) => s.setDevice);
  const reset = useStore((s) => s.reset);
  const setExportOpen = useUi((s) => s.setExportOpen);
  const leftOpen = useUi((s) => s.leftOpen);
  const rightOpen = useUi((s) => s.rightOpen);
  const setLeftOpen = useUi((s) => s.setLeftOpen);
  const setRightOpen = useUi((s) => s.setRightOpen);
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmLoad, setConfirmLoad] = useState(false);

  const session: SessionActions = {
    onSave: saveSessionFile,
    onLoad: () => setConfirmLoad(true),
    onReset: () => setConfirmReset(true),
  };

  return (
    <header className="topbar">
      <div className="topbar-group topbar-brand">
        <button
          type="button"
          className="icon-btn only-narrow"
          aria-label="Toggle element list"
          aria-expanded={leftOpen}
          onClick={() => setLeftOpen(!leftOpen)}
        >
          <ListTree size={18} />
        </button>
        <span className="logo" aria-hidden="true">
          <span className="logo-mark" />
        </span>
        <span className="logo-text">Palette Studio</span>
        <label className="sr-only" htmlFor="project-name">
          Project name
        </label>
        <input
          id="project-name"
          className="project-name"
          value={projectName}
          placeholder="Untitled project"
          maxLength={80}
          onChange={(e) => setProjectName(e.target.value)}
        />
      </div>

      <div className="topbar-group topbar-history">
        <button type="button" className="icon-btn" aria-label="Undo (Ctrl+Z)" title="Undo (Ctrl+Z)" disabled={!canUndo} onClick={undo}>
          <Undo2 size={18} />
        </button>
        <button
          type="button"
          className="icon-btn"
          aria-label="Redo (Ctrl+Shift+Z)"
          title="Redo (Ctrl+Shift+Z)"
          disabled={!canRedo}
          onClick={redo}
        >
          <Redo2 size={18} />
        </button>
      </div>

      <div className="topbar-group">
        <span className="hide-xs">
          <HarmonySelect id="harmony" />
        </span>
        <button type="button" className="btn" onClick={randomizeWithFeedback} title="Generate a palette (Space)" aria-label="Random palette (Space)">
          <Shuffle size={16} />
          <span className="hide-sm">Random</span>
          <kbd className="hide-sm">Space</kbd>
        </button>
      </div>

      <div className="topbar-group">
        <div className="segmented" role="group" aria-label="Preview mode">
          <button type="button" aria-pressed={mode === 'light'} aria-label="Light mode" title="Light mode" onClick={() => setMode('light')}>
            <Sun size={16} />
          </button>
          <button type="button" aria-pressed={mode === 'dark'} aria-label="Dark mode" title="Dark mode" onClick={() => setMode('dark')}>
            <Moon size={16} />
          </button>
        </div>
        <div className="segmented" role="group" aria-label="Device width">
          {DEVICES.map(({ value, label, Icon }) => (
            <button
              key={value}
              type="button"
              aria-pressed={device === value}
              aria-label={label}
              title={label}
              onClick={() => {
                markDeviceChosen();
                setDevice(value);
              }}
            >
              <Icon size={16} />
            </button>
          ))}
        </div>
        <span className="hide-xs">
          <SimSelect id="cb-sim" />
        </span>
      </div>

      <div className="topbar-group topbar-end">
        <span className="topbar-group hide-xs">
          <button type="button" className="icon-btn" aria-label="Save session to file" title="Save session" onClick={session.onSave}>
            <Save size={18} />
          </button>
          <button type="button" className="icon-btn" aria-label="Load session from file" title="Load session" onClick={session.onLoad}>
            <FolderOpen size={18} />
          </button>
          <button type="button" className="icon-btn" aria-label="Reset everything" title="Reset" onClick={session.onReset}>
            <RotateCcw size={18} />
          </button>
        </span>
        <button type="button" className="btn btn-primary" onClick={() => setExportOpen(true)} aria-label="Export">
          <Download size={16} />
          <span className="hide-sm">Export</span>
        </button>
        <OverflowMenu {...session} />
        <button
          type="button"
          className="icon-btn only-narrow"
          aria-label="Toggle editor panel"
          aria-expanded={rightOpen}
          onClick={() => setRightOpen(!rightOpen)}
        >
          <SlidersHorizontal size={18} />
        </button>
      </div>

      {confirmReset && (
        <ConfirmDialog
          title="Reset project?"
          message="This restores the default colours, radius and font. Your project name, notes, links and custom palettes are kept, and you can undo the reset."
          confirmLabel="Reset"
          danger
          onConfirm={() => {
            reset();
            toast('Project reset', 'info');
          }}
          onCancel={() => setConfirmReset(false)}
        />
      )}
      {confirmLoad && <LoadSessionDialog onClose={() => setConfirmLoad(false)} />}
    </header>
  );
}

/** Loading replaces notes, links and custom palettes, and Undo can't bring them back — confirm first. */
function LoadSessionDialog({ onClose }: { onClose(): void }) {
  const choose = (saveFirst: boolean) => {
    if (saveFirst) saveSessionFile();
    onClose();
    void loadSessionFile(); // file picker must open within this click
  };
  return (
    <Modal
      title="Replace current project?"
      onClose={onClose}
      size="md"
      role="alertdialog"
      initialFocus="[data-autofocus]"
      footer={
        <>
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn" onClick={() => choose(true)} data-autofocus>
            <Save size={14} /> Save current first
          </button>
          <button type="button" className="btn btn-danger" onClick={() => choose(false)}>
            Choose file…
          </button>
        </>
      }
    >
      <p className="dialog-message">
        Notes, links and custom palettes will be overwritten by the loaded session. This can’t be undone — save the current session first
        if you might want it back.
      </p>
    </Modal>
  );
}
