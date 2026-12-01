import { useState } from 'react';
import {
  Download,
  FolderOpen,

  ListTree,
  Monitor,
  Moon,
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
import { downloadText, pickTextFile, slugify } from '../hooks/files';
import { ConfirmDialog } from './ConfirmDialog';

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

export function TopBar() {
  const projectName = useStore((s) => s.projectName);
  const setProjectName = useStore((s) => s.setProjectName);
  const canUndo = useStore((s) => s.past.length > 0);
  const canRedo = useStore((s) => s.future.length > 0);
  const undo = useStore((s) => s.undo);
  const redo = useStore((s) => s.redo);
  const harmony = useStore((s) => s.harmony);
  const setHarmony = useStore((s) => s.setHarmony);
  const randomize = useStore((s) => s.randomize);
  const mode = useStore((s) => s.mode);
  const setMode = useStore((s) => s.setMode);
  const device = useStore((s) => s.device);
  const setDevice = useStore((s) => s.setDevice);
  const sim = useStore((s) => s.colorBlindSim);
  const setSim = useStore((s) => s.setColorBlindSim);
  const reset = useStore((s) => s.reset);
  const setExportOpen = useUi((s) => s.setExportOpen);
  const leftOpen = useUi((s) => s.leftOpen);
  const rightOpen = useUi((s) => s.rightOpen);
  const setLeftOpen = useUi((s) => s.setLeftOpen);
  const setRightOpen = useUi((s) => s.setRightOpen);
  const [confirmReset, setConfirmReset] = useState(false);

  const saveSession = () => {
    const json = useStore.getState().exportSession();
    downloadText(`palette-studio-${slugify(projectName)}.json`, json, 'application/json');
    toast('Session saved', 'success');
  };

  const loadSession = async () => {
    const f = await pickTextFile();
    if (!f) return;
    const res = useStore.getState().importSession(f.text);
    if (res.ok) toast(`Loaded session from ${f.name}`, 'success');
    else toast(res.error ?? 'Could not load session', 'error');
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

      <div className="topbar-group">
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
        <label className="sr-only" htmlFor="harmony">
          Harmony
        </label>
        <select id="harmony" className="select" value={harmony} onChange={(e) => setHarmony(e.target.value as Harmony)} title="Colour harmony used by Random">
          {HARMONIES.map((h) => (
            <option key={h.value} value={h.value}>
              {h.label}
            </option>
          ))}
        </select>
        <button type="button" className="btn" onClick={randomize} title="Generate a palette (Space)">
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
            <button key={value} type="button" aria-pressed={device === value} aria-label={label} title={label} onClick={() => setDevice(value)}>
              <Icon size={16} />
            </button>
          ))}
        </div>
        <label className="sr-only" htmlFor="cb-sim">
          Colour-blindness simulation
        </label>
        <select id="cb-sim" className="select" value={sim} onChange={(e) => setSim(e.target.value as ColorBlindSim)} title="Colour-blindness simulation">
          {SIMS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
      </div>

      <div className="topbar-group topbar-end">
        <button type="button" className="icon-btn" aria-label="Save session to file" title="Save session" onClick={saveSession}>
          <Save size={18} />
        </button>
        <button type="button" className="icon-btn" aria-label="Load session from file" title="Load session" onClick={loadSession}>
          <FolderOpen size={18} />
        </button>
        <button type="button" className="icon-btn" aria-label="Reset everything" title="Reset" onClick={() => setConfirmReset(true)}>
          <RotateCcw size={18} />
        </button>
        <button type="button" className="btn btn-primary" onClick={() => setExportOpen(true)}>
          <Download size={16} />
          <span className="hide-sm">Export</span>
        </button>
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
          message="This restores the default colours, radius, font and project name. Your notes, links and custom palettes are kept, and you can undo the reset."
          confirmLabel="Reset"
          danger
          onConfirm={() => {
            reset();
            toast('Project reset', 'info');
          }}
          onCancel={() => setConfirmReset(false)}
        />
      )}
    </header>
  );
}

