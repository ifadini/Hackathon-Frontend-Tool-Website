import { useMemo, useRef, useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import { useStore } from '../state/store';
import { buildMarkdown, buildTailwind, buildTokensJson } from '../lib/export';
import { useUi } from '../hooks/useUi';
import { copyText, downloadText, slugify } from '../hooks/files';
import { Modal } from './Modal';

type Tab = 'md' | 'tokens' | 'tailwind';
const TABS: { id: Tab; label: string }[] = [
  { id: 'md', label: 'Markdown brief' },
  { id: 'tokens', label: 'tokens.json' },
  { id: 'tailwind', label: 'Tailwind' },
];

export function ExportModal() {
  const open = useUi((s) => s.exportOpen);
  const setOpen = useUi((s) => s.setExportOpen);
  if (!open) return null;
  return <ExportModalInner onClose={() => setOpen(false)} />;
}

function ExportModalInner({ onClose }: { onClose(): void }) {
  const [tab, setTab] = useState<Tab>('md');
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | null>(null);
  // Snapshot state once when opened (export is read-only).
  const state = useMemo(() => useStore.getState(), []);

  const content = useMemo(() => {
    try {
      if (tab === 'md') return buildMarkdown(state);
      if (tab === 'tokens') return buildTokensJson(state);
      return buildTailwind(state);
    } catch (e) {
      return `Export failed: ${(e as Error).message}`;
    }
  }, [tab, state]);

  const filename = tab === 'md' ? `design-brief-${slugify(state.projectName)}.md` : tab === 'tokens' ? 'tokens.json' : 'tailwind.colors.js';
  const mime = tab === 'md' ? 'text/markdown' : tab === 'tokens' ? 'application/json' : 'text/javascript';

  const copy = async () => {
    const ok = await copyText(content);
    if (ok) {
      setCopied(true);
      if (timer.current) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), 1600);
    }
  };

  return (
    <Modal
      title="Export"
      onClose={onClose}
      size="lg"
      footer={
        <>
          <span className="muted small footer-note">{filename}</span>
          <button type="button" className="btn" onClick={copy} aria-live="polite">
            {copied ? <Check size={16} /> : <Copy size={16} />}
            {copied ? 'Copied!' : 'Copy to clipboard'}
          </button>
          <button type="button" className="btn btn-primary" onClick={() => downloadText(filename, content, mime)}>
            <Download size={16} /> Download
          </button>
        </>
      }
    >
      <div className="tabs tabs-sm" role="tablist" aria-label="Export format">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            className="tab"
            aria-selected={tab === t.id}
            onClick={() => {
              setTab(t.id);
              setCopied(false);
            }}
          >
            {t.label}
          </button>
        ))}
      </div>
      <p className="muted small">
        {tab === 'md'
          ? 'A design brief for an AI or developer: palette, element mapping, contrast, fonts, notes and references.'
          : tab === 'tokens'
            ? 'Design tokens (light & dark) as JSON.'
            : 'Paste into tailwind.config.js → theme.extend.colors.'}
      </p>
      <pre className="code-preview" tabIndex={0} aria-label={`${filename} preview`}>
        {content}
      </pre>
    </Modal>
  );
}
