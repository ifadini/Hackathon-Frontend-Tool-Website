import { useMemo } from 'react';
import { CheckCircle2, Wand2 } from 'lucide-react';
import { useStore } from '../state/store';
import { contrastIssues, requiredContrast } from '../lib/theme';
import { ELEMENT_BY_ID } from '../data/elements';
import { useActiveTheme, useResolvedColors } from '../hooks/useTheme';
import { useUi } from '../hooks/useUi';
import { ContrastBadge } from './ColorPanel';

export function useContrastIssues() {
  const theme = useActiveTheme();
  return useMemo(() => contrastIssues(theme), [theme]);
}

export function ContrastPanel() {
  const issues = useContrastIssues();
  const colors = useResolvedColors();
  const mode = useStore((s) => s.mode);
  const selected = useStore((s) => s.selectedElement);
  const selectElement = useStore((s) => s.selectElement);
  const fixContrast = useStore((s) => s.fixContrast);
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
          onClick={() => {
            for (const i of issues) fixContrast(i.elementId);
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
                <span className="pair-preview" style={{ background: colors[i.against], color: colors[i.elementId] }} aria-hidden="true">
                  Aa
                </span>
                <span className="contrast-text">
                  <span className="contrast-label">{el?.label ?? i.elementId}</span>
                  <span className="muted small">on {bg?.label ?? i.against}</span>
                </span>
                <ContrastBadge ratio={i.ratio} required={el ? requiredContrast(el) : 4.5} large={el?.kind === 'icon'} />
              </button>
              <button
                type="button"
                className="btn btn-sm"
                aria-label={`Fix contrast of ${el?.label ?? i.elementId}`}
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
