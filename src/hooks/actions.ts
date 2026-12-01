import { useStore } from '../state/store';
import { roleContrastProblems } from '../lib/harmony';
import { downloadText, pickTextFile, slugify } from './files';
import { toast } from './useUi';

/** Random palette (Space / Random button). Warns when locked roles make AA impossible. */
/** How many elements (both modes) carry a custom, unlinked colour. */
export function countCustomColors(): number {
  const { themes } = useStore.getState();
  return Object.values(themes).reduce(
    (n, t) => n + Object.values(t.elements).filter((e) => e.role === null).length,
    0,
  );
}

/** Toast when an action relinked (wiped) custom element colours. */
export function notifyCustomReset(before: number) {
  if (before > 0)
    toast(`${before} custom colour${before === 1 ? ' was reset to its role' : 's were reset to their roles'}. Press Ctrl+Z to undo.`, 'info');
}

export function randomizeWithFeedback() {
  const customBefore = countCustomColors();
  useStore.getState().randomize();
  notifyCustomReset(customBefore);
  const s = useStore.getState();
  const blocked = roleContrastProblems(s.themes[s.mode].roles, s.mode, s.locks).filter((p) => p.locked);
  if (blocked.length) {
    const pairs = blocked
      .slice(0, 2)
      .map((p) => `${p.fg} on ${p.bg}`)
      .join(', ');
    toast(`Locked colours make AA impossible for: ${pairs}${blocked.length > 2 ? '…' : ''}. Unlock a role to fix.`, 'info');
  }
}

export function saveSessionFile() {
  const s = useStore.getState();
  downloadText(`palette-studio-${slugify(s.projectName)}.json`, s.exportSession(), 'application/json');
  toast('Session saved', 'success');
}

export async function loadSessionFile() {
  const f = await pickTextFile();
  if (!f) return;
  const res = useStore.getState().importSession(f.text);
  if (res.ok) toast(`Loaded session from ${f.name}`, 'success');
  else toast(res.error ?? 'Could not load session', 'error');
}
