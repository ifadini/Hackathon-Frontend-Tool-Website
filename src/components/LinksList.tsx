import { useId, useState, type FormEvent } from 'react';
import { ArrowDown, ArrowUp, Check, ExternalLink, Pencil, Trash2, X } from 'lucide-react';
import { useStore } from '../state/store';
import { domainOf, validateUrl } from '../lib/links';
import type { RefLink } from '../state/types';
import { toast } from '../hooks/useUi';

export function LinksList() {
  const links = useStore((s) => s.links);
  const addLink = useStore((s) => s.addLink);
  const [url, setUrl] = useState('');
  const [label, setLabel] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const id = useId();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const res = addLink(url, label, note);
    if (!res.ok) {
      setError(res.error ?? 'Invalid URL');
      return;
    }
    setUrl('');
    setLabel('');
    setNote('');
    setError('');
  };

  return (
    <div className="links">
      <span className="section-label">Reference links</span>
      <form className="link-form" onSubmit={submit}>
        <div className="field">
          <label htmlFor={`${id}-url`} className="sr-only">
            URL
          </label>
          <input
            id={`${id}-url`}
            className="input input-sm"
            placeholder="https://dribbble.com/…"
            value={url}
            inputMode="url"
            aria-invalid={!!error}
            aria-describedby={error ? `${id}-err` : undefined}
            onChange={(e) => {
              setUrl(e.target.value);
              setError('');
            }}
          />
        </div>
        <div className="link-form-row">
          <label htmlFor={`${id}-label`} className="sr-only">
            Label (optional)
          </label>
          <input id={`${id}-label`} className="input input-sm" placeholder="Label (optional)" value={label} onChange={(e) => setLabel(e.target.value)} />
          <label htmlFor={`${id}-note`} className="sr-only">
            Note (optional)
          </label>
          <input id={`${id}-note`} className="input input-sm" placeholder="Why it’s relevant (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
          <button type="submit" className="btn btn-sm btn-primary" disabled={!url.trim()}>
            Add
          </button>
        </div>
        {error && (
          <p className="field-error" id={`${id}-err`} role="alert">
            {error}
          </p>
        )}
      </form>
      {links.length === 0 ? (
        <p className="empty small">No references yet — add sites whose look you like.</p>
      ) : (
        <ul className="link-list">
          {links.map((l, i) => (
            <LinkRow key={l.id} link={l} first={i === 0} last={i === links.length - 1} />
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * Letter avatar instead of a remote favicon: third-party favicon services answer
 * unknown domains with HTTP 404, which shows up as console errors.
 */
function SiteAvatar({ domain }: { domain: string }) {
  const letter = (domain.replace(/^www./, '')[0] ?? '?').toUpperCase();
  // stable neutral shade per domain (tool chrome stays grey)
  let h = 0;
  for (const ch of domain) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const shade = 42 + (h % 4) * 6;
  return (
    <span className="site-avatar" style={{ background: `hsl(220 6% ${shade}%)` }} aria-hidden="true">
      {letter}
    </span>
  );
}

function LinkRow({ link, first, last }: { link: RefLink; first: boolean; last: boolean }) {
  const updateLink = useStore((s) => s.updateLink);
  const removeLink = useStore((s) => s.removeLink);
  const moveLink = useStore((s) => s.moveLink);
  const [editing, setEditing] = useState(false);
  const [url, setUrl] = useState(link.url);
  const [label, setLabel] = useState(link.label);
  const [note, setNote] = useState(link.note);
  const [error, setError] = useState('');
  const domain = domainOf(link.url);
  const title = link.label || domain;

  if (editing) {
    const save = (e?: FormEvent) => {
      e?.preventDefault();
      const res = validateUrl(url);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      updateLink(link.id, { url: res.url, label: label.trim(), note: note.trim() });
      setEditing(false);
    };
    return (
      <li className="link-item is-editing">
        <form className="link-edit" onSubmit={save} onKeyDown={(e) => e.key === 'Escape' && (e.stopPropagation(), setEditing(false))}>
          <input
            className="input input-sm link-edit-url"
            aria-label="URL"
            value={url}
            aria-invalid={!!error}
            onChange={(e) => {
              setUrl(e.target.value);
              setError('');
            }}
            autoFocus
          />
          <div className="link-edit-row">
            <input className="input input-sm" aria-label="Label" placeholder={domain} value={label} onChange={(e) => setLabel(e.target.value)} />
            <input className="input input-sm" aria-label="Note" placeholder="Note" value={note} onChange={(e) => setNote(e.target.value)} />
            <button type="submit" className="icon-btn icon-btn-sm" aria-label="Save link">
              <Check size={14} />
            </button>
            <button type="button" className="icon-btn icon-btn-sm" aria-label="Cancel editing" onClick={() => setEditing(false)}>
              <X size={14} />
            </button>
          </div>
          {error && (
            <p className="field-error" role="alert">
              {error}
            </p>
          )}
        </form>
      </li>
    );
  }

  return (
    <li className="link-item">
      <SiteAvatar domain={domain} />
      <div className="link-text">
        <a href={link.url} target="_blank" rel="noopener noreferrer" className="link-title">
          {title}
          <ExternalLink size={12} aria-hidden="true" />
          <span className="sr-only"> (opens in new tab)</span>
        </a>
        <span className="muted small link-sub">{link.note || (link.label ? domain : link.url)}</span>
      </div>
      <div className="link-actions">
        <button
          type="button"
          className="icon-btn icon-btn-sm"
          aria-label={`Edit ${title}`}
          onClick={() => {
            setUrl(link.url);
            setLabel(link.label);
            setNote(link.note);
            setError('');
            setEditing(true);
          }}
        >
          <Pencil size={13} />
        </button>
        <button type="button" className="icon-btn icon-btn-sm" aria-label={`Move ${title} up`} disabled={first} onClick={() => moveLink(link.id, -1)}>
          <ArrowUp size={13} />
        </button>
        <button type="button" className="icon-btn icon-btn-sm" aria-label={`Move ${title} down`} disabled={last} onClick={() => moveLink(link.id, 1)}>
          <ArrowDown size={13} />
        </button>
        <button
          type="button"
          className="icon-btn icon-btn-sm"
          aria-label={`Delete ${title}`}
          onClick={() => {
            removeLink(link.id);
            toast('Link removed');
          }}
        >
          <Trash2 size={13} />
        </button>
      </div>
    </li>
  );
}
