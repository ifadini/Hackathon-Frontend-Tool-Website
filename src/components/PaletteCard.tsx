import { useEffect, useRef } from 'react';
import { Copy, Pencil, Star, Trash2 } from 'lucide-react';
import type { Mode, Palette, RoleId } from '../state/types';

const STRIP: RoleId[] = ['primary', 'secondary', 'accent', 'background', 'surface', 'text'];
const HOVER_DELAY = 300;

interface Props {
  palette: Palette;
  mode: Mode;
  onApply(): void;
  onFavorite(): void;
  onEdit(): void;
  onDuplicate(): void;
  onDelete(): void;
  onPreview(active: boolean): void;
}

export function PaletteCard({ palette, mode, onApply, onFavorite, onEdit, onDuplicate, onDelete, onPreview }: Props) {
  const timer = useRef<number | null>(null);
  const previewing = useRef(false);
  const roles = palette[mode];

  const start = () => {
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      previewing.current = true;
      onPreview(true);
    }, HOVER_DELAY);
  };
  const stop = () => {
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = null;
    if (previewing.current) {
      previewing.current = false;
      onPreview(false);
    }
  };
  useEffect(() => stop, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <li className="palette-card" onMouseEnter={start} onMouseLeave={stop}>
      <button
        type="button"
        className="palette-apply"
        onClick={() => {
          stop();
          onApply();
        }}
        aria-label={`Apply palette ${palette.name}`}
      >
        <span className="palette-strip" aria-hidden="true">
          {STRIP.map((r) => (
            <span key={r} style={{ background: roles[r] }} title={`${r} ${roles[r]}`} />
          ))}
        </span>
        <span className="palette-name">
          {palette.name}
          {!palette.builtIn && <span className="tag">Custom</span>}
        </span>
      </button>
      <div className="palette-actions">
        <button
          type="button"
          className={`icon-btn icon-btn-sm${palette.favorite ? ' is-fav' : ''}`}
          aria-pressed={palette.favorite}
          aria-label={palette.favorite ? `Unfavourite ${palette.name}` : `Favourite ${palette.name}`}
          title="Favourite"
          onClick={onFavorite}
        >
          <Star size={14} fill={palette.favorite ? 'currentColor' : 'none'} />
        </button>
        <button
          type="button"
          className="icon-btn icon-btn-sm"
          aria-label={`Edit ${palette.name}`}
          title={palette.builtIn ? 'Built-in palettes can’t be edited — duplicate it first' : 'Edit'}
          disabled={palette.builtIn}
          onClick={onEdit}
        >
          <Pencil size={14} />
        </button>
        <button type="button" className="icon-btn icon-btn-sm" aria-label={`Duplicate ${palette.name}`} title="Duplicate" onClick={onDuplicate}>
          <Copy size={14} />
        </button>
        {!palette.builtIn && (
          <button type="button" className="icon-btn icon-btn-sm" aria-label={`Delete ${palette.name}`} title="Delete" onClick={onDelete}>
            <Trash2 size={14} />
          </button>
        )}
      </div>
    </li>
  );
}
