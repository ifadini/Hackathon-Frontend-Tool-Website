import { useId, useState } from 'react';
import { HexColorPicker } from 'react-colorful';
import { normalizeHex } from '../lib/color';
import { ROLE_IDS, type Mode, type Palette, type RoleColors, type RoleId } from '../state/types';
import { Modal } from './Modal';
import { roleLabel } from './ColorPanel';

interface Props {
  palette: Palette;
  onSave(patch: { name: string; light: RoleColors; dark: RoleColors }): void;
  onClose(): void;
}

/** Rename a palette and edit each role for light & dark. */
export function PaletteEditor({ palette, onSave, onClose }: Props) {
  const [name, setName] = useState(palette.name);
  const [sets, setSets] = useState<Record<Mode, RoleColors>>({ light: { ...palette.light }, dark: { ...palette.dark } });
  const [tab, setTab] = useState<Mode>('light');
  const [open, setOpen] = useState<RoleId | null>(null);
  const [drafts, setDrafts] = useState<Partial<Record<RoleId, string>>>({});
  const nameId = useId();

  const setRole = (r: RoleId, hex: string) => setSets((s) => ({ ...s, [tab]: { ...s[tab], [r]: hex } }));

  const save = () => {
    if (!name.trim()) return;
    onSave({ name: name.trim(), light: sets.light, dark: sets.dark });
    onClose();
  };

  return (
    <Modal
      title="Edit palette"
      onClose={onClose}
      size="md"
      footer={
        <>
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn btn-primary" onClick={save} disabled={!name.trim()}>
            Save palette
          </button>
        </>
      }
    >
      <div className="field">
        <label htmlFor={nameId}>Name</label>
        <input id={nameId} className="input" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
        {!name.trim() && <p className="field-error">Name can’t be empty.</p>}
      </div>
      <div className="tabs tabs-sm" role="tablist" aria-label="Mode">
        {(['light', 'dark'] as Mode[]).map((m) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={tab === m}
            className="tab"
            onClick={() => {
              setTab(m);
              setOpen(null);
              setDrafts({});
            }}
          >
            {m === 'light' ? 'Light' : 'Dark'}
          </button>
        ))}
      </div>
      <ul className="pe-roles">
        {ROLE_IDS.map((r) => {
          const hex = sets[tab][r];
          const draft = drafts[r] ?? hex;
          const invalid = drafts[r] !== undefined && !normalizeHex(drafts[r] as string);
          return (
            <li key={r} className="pe-role">
              <div className="pe-row">
                <button
                  type="button"
                  className="swatch-btn swatch-btn-lg"
                  style={{ background: hex }}
                  aria-expanded={open === r}
                  aria-label={`${open === r ? 'Close' : 'Open'} picker for ${r}`}
                  onClick={() => setOpen(open === r ? null : r)}
                />
                <label className="pe-name" htmlFor={`${nameId}-${r}`}>
                  {roleLabel(r)}
                </label>
                <input
                  id={`${nameId}-${r}`}
                  className="input input-mono input-sm"
                  value={draft}
                  aria-invalid={invalid}
                  onChange={(e) => {
                    const v = e.target.value;
                    setDrafts((d) => ({ ...d, [r]: v }));
                    const n = normalizeHex(v);
                    if (n) setRole(r, n);
                  }}
                  onBlur={() => setDrafts((d) => ({ ...d, [r]: undefined }))}
                />
              </div>
              {invalid && <p className="field-error">Invalid hex</p>}
              {open === r && (
                <HexColorPicker
                  className="picker-sm"
                  color={hex}
                  onChange={(h) => {
                    const n = normalizeHex(h);
                    if (n) {
                      setRole(r, n);
                      setDrafts((d) => ({ ...d, [r]: undefined }));
                    }
                  }}
                />
              )}
            </li>
          );
        })}
      </ul>
    </Modal>
  );
}
