import { useEffect, useId, useMemo, useState } from 'react';
import { HexColorPicker } from 'react-colorful';
import { Link2, Lock, LockOpen, X } from 'lucide-react';
import { useStore } from '../state/store';
import { ELEMENTS, ELEMENT_BY_ID } from '../data/elements';
import { FONT_PAIRS } from '../data/fonts';
import { contrastLabel, normalizeHex } from '../lib/color';
import { contrastPairs } from '../lib/theme';
import { ROLE_IDS, type EditOpts, type Hex, type RoleId } from '../state/types';
import { useActiveTheme, useResolvedColors } from '../hooks/useTheme';
import { ColorEditor } from './ColorEditor';
import { ColorFields } from './ColorFields';
import { toast } from '../hooks/useUi';

export const roleLabel = (r: RoleId) => r.charAt(0).toUpperCase() + r.slice(1);

/**
 * Ratio + verdict. Text shows its WCAG level (AA/AAA…); non-text (icons, WCAG 1.4.11)
 * has no AAA, so it shows "Pass/Fail 3:1".
 */
export function ContrastBadge({ ratio, required, nonText }: { ratio: number; required: number; nonText?: boolean }) {
  const pass = ratio >= required;
  const verdict = contrastLabel(ratio, nonText);
  return (
    <span
      className={`badge ${pass ? 'badge-pass' : 'badge-fail'}`}
      title={nonText ? `Non-text contrast (icons) needs ${required}:1` : `Text needs ${required}:1 for AA`}
    >
      {ratio.toFixed(2)}:1 · {verdict}
    </span>
  );
}

export function ColorPanel() {
  const theme = useActiveTheme();
  const colors = useResolvedColors();
  const selected = useStore((s) => s.selectedElement);
  const selectedRole = useStore((s) => s.selectedRole);
  const selectElement = useStore((s) => s.selectElement);
  const selectRole = useStore((s) => s.selectRole);
  const setElementColor = useStore((s) => s.setElementColor);
  const setRoleColor = useStore((s) => s.setRoleColor);
  const linkElement = useStore((s) => s.linkElement);
  const setHeroGradient = useStore((s) => s.setHeroGradient);
  const locks = useStore((s) => s.locks);
  const toggleLock = useStore((s) => s.toggleLock);
  const mode = useStore((s) => s.mode);
  const relinkAll = useStore((s) => s.relinkAll);
  const linkId = useId();
  const [editRole, setEditRole] = useState(false);

  useEffect(() => setEditRole(false), [selected]);

  const def = selected ? ELEMENT_BY_ID[selected] : undefined;
  const linkedRole: RoleId | null = def ? theme.elements[def.id]?.role ?? null : null;
  const roleTarget: RoleId | null = def ? (editRole && linkedRole ? linkedRole : null) : selectedRole;

  const usage = useMemo(() => {
    const count: Partial<Record<RoleId, number>> = {};
    for (const e of ELEMENTS) {
      const r = theme.elements[e.id]?.role;
      if (r) count[r] = (count[r] ?? 0) + 1;
    }
    return count;
  }, [theme]);

  const pairs = useMemo(() => (selected ? contrastPairs(theme).filter((p) => p.elementId === selected) : []), [theme, selected]);
  const customCount = ELEMENTS.filter((e) => (theme.elements[e.id]?.role ?? null) === null).length;

  let hex: Hex | null = null;
  let onChange: ((h: Hex, opts?: EditOpts) => void) | null = null;
  if (roleTarget) {
    hex = theme.roles[roleTarget];
    onChange = (h, opts) => setRoleColor(roleTarget, h, opts);
  } else if (def) {
    hex = colors[def.id];
    onChange = (h, opts) => setElementColor(def.id, h, opts);
  }

  return (
    <div className="color-panel">
      {def ? (
        <div className="target-head">
          <span className="swatch swatch-lg" style={{ background: colors[def.id] }} aria-hidden="true" />
          <div className="target-meta">
            <h3>{def.label}</h3>
            <code className="muted small">
              {def.id} · {mode}
            </code>
          </div>
          <button type="button" className="icon-btn" aria-label="Deselect element" onClick={() => selectElement(null)}>
            <X size={16} />
          </button>
        </div>
      ) : selectedRole ? (
        <div className="target-head">
          <span className="swatch swatch-lg" style={{ background: theme.roles[selectedRole] }} aria-hidden="true" />
          <div className="target-meta">
            <h3>{roleLabel(selectedRole)} role</h3>
            <span className="muted small">
              Used by {usage[selectedRole] ?? 0} linked element{usage[selectedRole] === 1 ? '' : 's'} · {mode}
            </span>
          </div>
          <button type="button" className="icon-btn" aria-label="Deselect role" onClick={() => selectRole(null)}>
            <X size={16} />
          </button>
        </div>
      ) : (
        <p className="hint">Click any part of the preview, an element in the list, or a palette role below to edit its colour.</p>
      )}

      {def && (
        <div className="link-row">
          <div className="field field-inline">
            <label htmlFor={linkId}>Linked to role</label>
            <select
              id={linkId}
              className="select"
              value={linkedRole ?? ''}
              onChange={(e) => linkElement(def.id, (e.target.value || null) as RoleId | null)}
            >
              <option value="">None (custom colour)</option>
              {ROLE_IDS.map((r) => (
                <option key={r} value={r}>
                  {roleLabel(r)}
                </option>
              ))}
            </select>
          </div>
          {linkedRole && (
            <label className="toggle">
              <input type="checkbox" checked={editRole} onChange={(e) => setEditRole(e.target.checked)} />
              <span>
                Edit <strong>{roleLabel(linkedRole)}</strong> role instead
                <span className="muted"> — updates {usage[linkedRole] ?? 0} linked elements</span>
              </span>
            </label>
          )}
          {linkedRole && !editRole && <p className="muted small">Changing the colour here unlinks this element from its role.</p>}
        </div>
      )}

      {hex && onChange && <ColorEditor key={roleTarget ?? def?.id} hex={hex} onChange={onChange} />}

      {pairs.length > 0 && (
        <div className="contrast-line">
          <span className="section-label">Contrast</span>
          {pairs.map((p) => (
            <div key={p.key} className="contrast-pair">
              <span className="pair-preview" style={{ background: p.bg, color: p.fg }} aria-hidden="true">
                Aa
              </span>
              <span className="muted small contrast-pair-label">
                vs {ELEMENT_BY_ID[p.against]?.label ?? p.against}
                {p.note ? ` · ${p.note}` : ''}
              </span>
              <ContrastBadge ratio={p.ratio} required={p.required} nonText={p.nonText} />
            </div>
          ))}
        </div>
      )}

      {def?.id === 'hero.bg' && <HeroGradient from={colors['hero.bg']} to={theme.heroGradientTo} onSet={setHeroGradient} />}

      <section className="panel-section">
        <div className="section-head">
          <h3 className="section-label">Palette roles · {mode}</h3>
          <button
            type="button"
            className="btn btn-sm"
            title="Link every element back to its default role, so palettes and Random recolour everything again (undoable)"
            onClick={() => {
              relinkAll();
              toast('All elements relinked to their roles', 'success');
            }}
          >
            <Link2 size={13} /> Relink all
          </button>
        </div>
        <p className="muted small">
          {customCount === 0
            ? 'Every element follows its role.'
            : `${customCount} element${customCount === 1 ? ' has' : 's have'} a custom colour. Applying a palette or Random resets custom colours to their roles (undo with Ctrl+Z).`}
        </p>
        <ul className="role-grid">
          {ROLE_IDS.map((r) => (
            <li key={r} className={`role-row${selectedRole === r && !def ? ' is-selected' : ''}`}>
              <button type="button" className="role-btn" onClick={() => selectRole(r)} aria-label={`Edit ${r} role (${theme.roles[r]})`}>
                <span className="swatch" style={{ background: theme.roles[r] }} aria-hidden="true" />
                <span className="role-name">{roleLabel(r)}</span>
                <code className="el-hex">{theme.roles[r]}</code>
              </button>
              <button
                type="button"
                className={`icon-btn icon-btn-sm${locks[r] ? ' is-on' : ''}`}
                aria-pressed={!!locks[r]}
                aria-label={`${locks[r] ? 'Unlock' : 'Lock'} ${r} for Random`}
                title={locks[r] ? 'Locked — Random keeps this colour' : 'Lock so Random keeps this colour'}
                onClick={() => toggleLock(r)}
              >
                {locks[r] ? <Lock size={13} /> : <LockOpen size={13} />}
              </button>
            </li>
          ))}
        </ul>
      </section>

      <GlobalControls />
    </div>
  );
}

function HeroGradient({ from, to, onSet }: { from: Hex; to: Hex | null; onSet(to: Hex | null): void }) {
  const id = useId();
  return (
    <section className="panel-section">
      <label className="toggle" htmlFor={id}>
        <input id={id} type="checkbox" checked={to !== null} onChange={(e) => onSet(e.target.checked ? from : null)} />
        <span>Gradient background</span>
      </label>
      {to !== null && (
        <div className="gradient-editor">
          <div className="gradient-strip" style={{ background: `linear-gradient(90deg, ${from}, ${to})` }} aria-hidden="true" />
          <span className="section-label">Second colour</span>
          <HexColorPicker
            className="picker-sm"
            color={to}
            onChange={(h) => {
              const n = normalizeHex(h);
              if (n) onSet(n);
            }}
          />
          <ColorFields hex={to} onCommit={onSet} />
        </div>
      )}
    </section>
  );
}

function GlobalControls() {
  const radius = useStore((s) => s.radius);
  const setRadius = useStore((s) => s.setRadius);
  const fontPairId = useStore((s) => s.fontPairId);
  const setFontPair = useStore((s) => s.setFontPair);
  const rid = useId();
  const fid = useId();
  return (
    <section className="panel-section">
      <h3 className="section-label">Global</h3>
      <div className="field">
        <label htmlFor={rid} className="field-row">
          <span>Border radius</span>
          <output className="muted small">{radius}px</output>
        </label>
        <input id={rid} type="range" min={0} max={24} step={1} value={radius} onChange={(e) => setRadius(Number(e.target.value))} />
      </div>
      <div className="field">
        <label htmlFor={fid}>Font pair</label>
        <select id={fid} className="select" value={fontPairId} onChange={(e) => setFontPair(e.target.value)}>
          {FONT_PAIRS.map((f) => (
            <option key={f.id} value={f.id}>
              {f.label}
            </option>
          ))}
        </select>
      </div>
    </section>
  );
}
