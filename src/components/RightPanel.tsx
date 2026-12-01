import { useEffect, useRef } from 'react';
import { useStore } from '../state/store';
import { useUi, type RightTab } from '../hooks/useUi';
import { ColorPanel } from './ColorPanel';
import { PalettePanel } from './PalettePanel';
import { ContrastPanel, useContrastIssues } from './ContrastPanel';

const TABS: { id: RightTab; label: string }[] = [
  { id: 'color', label: 'Colour' },
  { id: 'palettes', label: 'Palettes' },
  { id: 'contrast', label: 'Contrast' },
];

export function RightPanel() {
  const tab = useUi((s) => s.rightTab);
  const setTab = useUi((s) => s.setRightTab);
  const selected = useStore((s) => s.selectedElement);
  const selectedRole = useStore((s) => s.selectedRole);
  const issues = useContrastIssues();
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  // Selecting something (e.g. by clicking the preview) jumps to the Colour tab.
  useEffect(() => {
    if (selected || selectedRole) setTab('color');
  }, [selected, selectedRole, setTab]);

  const onKey = (e: React.KeyboardEvent) => {
    const idx = TABS.findIndex((t) => t.id === tab);
    let next = -1;
    if (e.key === 'ArrowRight') next = (idx + 1) % TABS.length;
    else if (e.key === 'ArrowLeft') next = (idx - 1 + TABS.length) % TABS.length;
    if (next >= 0) {
      e.preventDefault();
      setTab(TABS[next].id);
      tabRefs.current[TABS[next].id]?.focus();
    }
  };

  return (
    <div className="right-panel">
      <div className="tabs" role="tablist" aria-label="Editor panels" onKeyDown={onKey}>
        {TABS.map((t) => (
          <button
            key={t.id}
            ref={(el) => (tabRefs.current[t.id] = el)}
            type="button"
            role="tab"
            id={`tab-${t.id}`}
            aria-selected={tab === t.id}
            aria-controls={`tabpanel-${t.id}`}
            tabIndex={tab === t.id ? 0 : -1}
            className="tab"
            onClick={() => setTab(t.id)}
          >
            {t.label}
            {t.id === 'contrast' && issues.length > 0 && (
              <span className="count-badge" aria-label={`${issues.length} issues`}>
                {issues.length}
              </span>
            )}
          </button>
        ))}
      </div>
      <div className="panel-scroll" role="tabpanel" id={`tabpanel-${tab}`} aria-labelledby={`tab-${tab}`}>
        {tab === 'color' && <ColorPanel />}
        {tab === 'palettes' && <PalettePanel />}
        {tab === 'contrast' && <ContrastPanel />}
      </div>
    </div>
  );
}
