import { useEffect, useId, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, NotebookPen } from 'lucide-react';
import { useStore } from '../state/store';
import { useUi } from '../hooks/useUi';
import { useDebouncedCallback } from '../hooks/useDebouncedCallback';
import { Markdown } from './Markdown';
import { LinksList } from './LinksList';

/** Bottom drawer: Markdown notes + reference links. */
export function NotesDrawer() {
  const open = useUi((s) => s.notesOpen);
  const setOpen = useUi((s) => s.setNotesOpen);
  const linkCount = useStore((s) => s.links.length);
  const hasNotes = useStore((s) => s.notes.trim().length > 0);
  const bodyId = useId();
  return (
    <section className={`drawer${open ? ' is-open' : ''}`} aria-label="Notes and references">
      <button type="button" className="drawer-toggle" aria-expanded={open} aria-controls={bodyId} onClick={() => setOpen(!open)}>
        <NotebookPen size={16} aria-hidden="true" />
        <span>Notes &amp; references</span>
        <span className="muted small">
          {hasNotes ? 'notes' : 'no notes'} · {linkCount} link{linkCount === 1 ? '' : 's'}
        </span>
        <span className="drawer-chevron">{open ? <ChevronDown size={16} /> : <ChevronUp size={16} />}</span>
      </button>
      {open && (
        <div className="drawer-body" id={bodyId}>
          <NotesEditor />
          <LinksList />
        </div>
      )}
    </section>
  );
}

function NotesEditor() {
  const notes = useStore((s) => s.notes);
  const setNotes = useStore((s) => s.setNotes);
  const [draft, setDraft] = useState(notes);
  const [view, setView] = useState<'write' | 'preview'>('write');
  const lastSent = useRef(notes);
  const id = useId();
  const save = useDebouncedCallback((v: string) => {
    lastSent.current = v;
    setNotes(v);
  }, 300);

  // Don't lose the last keystrokes on reload / tab close.
  useEffect(() => {
    const flush = () => save.flush();
    window.addEventListener('pagehide', flush);
    window.addEventListener('beforeunload', flush);
    return () => {
      window.removeEventListener('pagehide', flush);
      window.removeEventListener('beforeunload', flush);
    };
  }, [save]);

  // External changes (session import / reset) replace the draft.
  useEffect(() => {
    if (notes !== lastSent.current) {
      lastSent.current = notes;
      setDraft(notes);
    }
  }, [notes]);

  return (
    <div className="notes">
      <div className="notes-head">
        <label htmlFor={id} className="section-label">
          Notes (Markdown)
        </label>
        <div className="segmented segmented-sm" role="group" aria-label="Notes view">
          <button type="button" aria-pressed={view === 'write'} onClick={() => setView('write')}>
            Write
          </button>
          <button type="button" aria-pressed={view === 'preview'} onClick={() => setView('preview')}>
            Preview
          </button>
        </div>
      </div>
      {view === 'write' ? (
        <textarea
          id={id}
          className="input textarea notes-text"
          value={draft}
          placeholder={'Brand vibe, audience, must-haves…\n\n## Mood\n- calm, trustworthy\n- **not** corporate'}
          onChange={(e) => {
            setDraft(e.target.value);
            save.call(e.target.value);
          }}
          onBlur={() => save.flush()}
        />
      ) : (
        <div className="notes-preview" tabIndex={0} aria-label="Notes preview">
          <Markdown source={draft} />
        </div>
      )}
      <span className="muted small notes-count" aria-live="off">
        {draft.length.toLocaleString()} characters
      </span>
    </div>
  );
}
