import { useId, useMemo, useState } from 'react';
import { FileDown, FileUp, ListPlus, Plus, Star } from 'lucide-react';
import { useStore } from '../state/store';
import type { Palette } from '../state/types';
import { useUi, toast } from '../hooks/useUi';
import { downloadText, pickTextFile } from '../hooks/files';
import { countCustomColors, notifyCustomReset } from '../hooks/actions';
import { PaletteCard } from './PaletteCard';
import { PaletteEditor } from './PaletteEditor';
import { PromptDialog } from './PromptDialog';
import { ConfirmDialog } from './ConfirmDialog';
import { Modal } from './Modal';

export function PalettePanel() {
  const palettes = useStore((s) => s.palettes);
  const mode = useStore((s) => s.mode);
  const applyPalette = useStore((s) => s.applyPalette);
  const toggleFavorite = useStore((s) => s.toggleFavorite);
  const duplicatePalette = useStore((s) => s.duplicatePalette);
  const deletePalette = useStore((s) => s.deletePalette);
  const updatePalette = useStore((s) => s.updatePalette);
  const saveCurrentAsPalette = useStore((s) => s.saveCurrentAsPalette);
  const setPreviewRoles = useUi((s) => s.setPreviewRoles);
  const [favOnly, setFavOnly] = useState(false);
  const [editing, setEditing] = useState<Palette | null>(null);
  const [deleting, setDeleting] = useState<Palette | null>(null);
  const [naming, setNaming] = useState(false);
  const [hexList, setHexList] = useState(false);
  const favId = useId();

  /** Built-ins are canonical: editing one duplicates it and opens the copy. */
  const editPalette = (p: Palette) => {
    if (!p.builtIn) {
      setEditing(p);
      return;
    }
    const before = new Set(useStore.getState().palettes.map((x) => x.id));
    duplicatePalette(p.id);
    const copy = useStore.getState().palettes.find((x) => !before.has(x.id));
    if (copy) {
      setFavOnly(false);
      setEditing(copy);
      toast(`Editing a copy of “${p.name}”`, 'info');
    }
  };

  const shown = useMemo(() => (favOnly ? palettes.filter((p) => p.favorite) : palettes), [palettes, favOnly]);
  const customs = palettes.filter((p) => !p.builtIn);

  const importJson = async () => {
    const f = await pickTextFile();
    if (!f) return;
    const res = useStore.getState().importPalettes(f.text);
    if (res.ok) toast(`Imported ${res.count ?? 0} palette${res.count === 1 ? '' : 's'}`, 'success');
    else toast(res.error ?? 'Import failed', 'error');
  };

  const exportJson = () => {
    if (customs.length === 0) {
      toast('No custom palettes to export yet', 'info');
      return;
    }
    downloadText('palettes.json', JSON.stringify(customs, null, 2), 'application/json');
  };

  return (
    <div className="palette-panel">
      <div className="toolbar-wrap">
        <button type="button" className="btn btn-sm" onClick={() => setNaming(true)}>
          <Plus size={14} /> Save current
        </button>
        <button type="button" className="btn btn-sm" onClick={() => setHexList(true)}>
          <ListPlus size={14} /> From hex list
        </button>
        <button type="button" className="btn btn-sm" onClick={importJson}>
          <FileUp size={14} /> Import JSON
        </button>
        <button type="button" className="btn btn-sm" onClick={exportJson}>
          <FileDown size={14} /> Export JSON
        </button>
      </div>
      <label className="toggle" htmlFor={favId}>
        <input id={favId} type="checkbox" checked={favOnly} onChange={(e) => setFavOnly(e.target.checked)} />
        <Star size={14} aria-hidden="true" /> <span>Favourites only</span>
      </label>
      <p className="muted small">Hover a card to preview it, click to apply. Showing {mode} variants.</p>
      {shown.length === 0 ? (
        <p className="empty">{favOnly ? 'No favourites yet — star a palette to pin it here.' : 'No palettes.'}</p>
      ) : (
        <ul className="palette-list" onMouseLeave={() => setPreviewRoles(null)}>
          {shown.map((p) => (
            <PaletteCard
              key={p.id}
              palette={p}
              mode={mode}
              onApply={() => {
                setPreviewRoles(null);
                const customBefore = countCustomColors();
                applyPalette(p.id);
                toast(`Applied “${p.name}”`, 'success');
                notifyCustomReset(customBefore);
              }}
              onFavorite={() => toggleFavorite(p.id)}
              onEdit={() => editPalette(p)}
              onDuplicate={() => {
                duplicatePalette(p.id);
                toast(`Duplicated “${p.name}”`, 'success');
              }}
              onDelete={() => setDeleting(p)}
              onPreview={(on) => setPreviewRoles(on ? p[mode] : null)}
            />
          ))}
        </ul>
      )}

      {editing && <PaletteEditor palette={editing} onSave={(patch) => updatePalette(editing.id, patch)} onClose={() => setEditing(null)} />}
      {deleting && (
        <ConfirmDialog
          title="Delete palette?"
          message={`“${deleting.name}” will be removed from your custom palettes.`}
          confirmLabel="Delete"
          danger
          onConfirm={() => {
            deletePalette(deleting.id);
            toast('Palette deleted');
          }}
          onCancel={() => setDeleting(null)}
        />
      )}
      {naming && (
        <PromptDialog
          title="Save current palette"
          label="Palette name"
          placeholder="e.g. Ocean breeze"
          onSubmit={(name) => {
            saveCurrentAsPalette(name);
            toast(`Saved “${name}”`, 'success');
          }}
          onCancel={() => setNaming(false)}
        />
      )}
      {hexList && <HexListDialog onClose={() => setHexList(false)} />}
    </div>
  );
}

function HexListDialog({ onClose }: { onClose(): void }) {
  const [name, setName] = useState('From hex list');
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const id = useId();
  const create = () => {
    const res = useStore.getState().createPaletteFromHexList(name.trim() || 'From hex list', text);
    if (res.ok) {
      toast('Palette created', 'success');
      onClose();
    } else setError(res.error ?? 'Could not parse colours');
  };
  return (
    <Modal
      title="Palette from hex list"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn btn-primary" onClick={create}>
            Create palette
          </button>
        </>
      }
    >
      <div className="field">
        <label htmlFor={`${id}-n`}>Name</label>
        <input id={`${id}-n`} className="input" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor={`${id}-t`}>Colours</label>
        <textarea
          id={`${id}-t`}
          className="input textarea input-mono"
          rows={6}
          placeholder={'#264653, #2a9d8f, #e9c46a\n#f4a261 #e76f51'}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setError('');
          }}
          aria-invalid={!!error}
        />
        <p className="muted small">Paste hex codes separated by commas, spaces or new lines (e.g. from coolors.co). At least 3. They fill roles in order — primary, secondary, accent, background, surface, text… — the rest are derived.</p>
        {error && (
          <p className="field-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </Modal>
  );
}
