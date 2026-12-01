import { useStore } from '../state/store';
import { roleContrastProblems } from '../lib/harmony';
import { downloadText, pickTextFile, slugify } from './files';
import { toast } from './useUi';

/** Random palette (Space / Random button). Warns when locked roles make AA impossible. */
export function randomizeWithFeedback() {
  useStore.getState().randomize();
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
