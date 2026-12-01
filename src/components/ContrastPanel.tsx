import { useMemo } from 'react';
import { CheckCircle2, Wand2 } from 'lucide-react';
import { useStore } from '../state/store';
import { contrastIssues } from '../lib/theme';
import { ELEMENT_BY_ID } from '../data/elements';
import { useActiveTheme } from '../hooks/useTheme';
import { toast, useUi } from '../hooks/useUi';
import { ContrastBadge } from './ColorPanel';

export function useContrastIssues() {
  const theme = useActiveTheme();
  return useMemo(() => contrastIssues(theme), [theme]);
}

export function ContrastPanel() {
  const issues = useContrastIssues();
  const mode = useStore((s) => s.mode);
  const selected = useStore((s) => s.selectedElement);
  const selectElement = useStore((s) => s.selectElement);
  const fixContrast = useStore((s) => s.fixContrast);
  const fixAllContrast = useStore((s) => s.fixAllContrast);
  const setRightTab = useUi((s) => s.setRightTab);

  if (issues.length === 0) {
    return (
      <div className="empty-state">
        <CheckCircle2 size={28} aria-hidden="true" />
        <p>All text passes WCAG AA ✓</p>
        <span className="muted small">Checked {mode} mode. Switch modes to check the other theme.</span>
      </div>
    );
  }

  return (
    <div className="contrast-panel">
      <div className="panel-subhead">
        <p className="muted small">
          {issues.length} pair{issues.length === 1 ? '' : 's'} below AA in {mode} mode. Text needs 4.5:1, icons 3:1.
        </p>
        <button
          type="button"
          className="btn btn-sm"
          title="Fix every listed pair in one step (undoable)"
          onClick={() => {
            const before = issues.length;
            const remaining = fixAllContrast();
            const fixed = Math.max(0, before - remaining);
            if (remaining === 0) toast(`Fixed ${fixed} pair${fixed === 1 ? '' : 's'} — all text passes AA`, 'success');
            else toast(`Fixed ${fixed}, ${remaining} still below AA — locked or conflicting colours`, 'info');
          }}
        >
          <Wand2 size={14} /> Fix all
        </button>
      </div>
      <ul className="contrast-list">
        {issues.map((i) => {
          const el = ELEMENT_BY_ID[i.elementId];
          const bg = ELEMENT_BY_ID[i.against];
          return (
            <li key={i.elementId} className={`contrast-row${selected === i.elementId ? ' is-selected' : ''}`}>
              <button
                type="button"
                className="contrast-main"
                onClick={() => {
                  selectElement(i.elementId);
                  setRightTab('color');
                }}
              >
                <span className="pair-preview" style={{ background: i.bg, color: i.fg }} aria-hidden="true">
                  Aa
                </span>
                <span className="contrast-text">
                  <span className="contrast-label">{el?.label ?? i.elementId}</span>
                  <span className="muted small">
                    on {bg?.label ?? i.against}
                    {i.note ? ` · ${i.note}` : ''}
                  </span>
                </span>
                <ContrastBadge ratio={i.ratio} required={i.required} nonText={i.required < 4.5} />
              </button>
              <button
                type="button"
                className="btn btn-sm"
                aria-label={`Fix contrast of ${el?.label ?? i.elementId}`}
                title={fixTooltip(el?.label ?? i.elementId, bg?.label ?? i.against, i.required)}
                onClick={() => fixContrast(i.elementId)}
              >
                Fix
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

const fixTooltip = (label: string, against: string, target: number) =>
  `Adjusts lightness (hue stays) so ${label} reaches ${target}:1 on ${against}: first the linked role, ` +
  'then the background’s role, so every element using them still passes. It unlinks this element only if neither works ' +
  '(“Relink all” in the Colour tab undoes that).';
