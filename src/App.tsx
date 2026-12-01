import { useEffect } from 'react';
import { TopBar } from './components/TopBar';
import { ElementList } from './components/ElementList';
import { RightPanel } from './components/RightPanel';
import { NotesDrawer } from './components/NotesPanel';
import { ExportModal } from './components/ExportModal';
import { Toasts } from './components/Toasts';
import { Preview } from './preview/Preview';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import { useNarrowDefaults } from './hooks/useNarrowDefaults';
import { useUi } from './hooks/useUi';
import { useStore } from './state/store';

export default function App() {
  useKeyboardShortcuts();
  useNarrowDefaults();
  const leftOpen = useUi((s) => s.leftOpen);
  const rightOpen = useUi((s) => s.rightOpen);
  const setLeftOpen = useUi((s) => s.setLeftOpen);
  const setRightOpen = useUi((s) => s.setRightOpen);
  const projectName = useStore((s) => s.projectName);

  useEffect(() => {
    document.title = projectName ? `${projectName} · Palette Studio` : 'Palette Studio';
  }, [projectName]);

  // Escape closes the narrow-screen drawers.
  useEffect(() => {
    if (!leftOpen && !rightOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector('[aria-modal="true"]')) {
        setLeftOpen(false);
        setRightOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [leftOpen, rightOpen, setLeftOpen, setRightOpen]);

  return (
    <div className="app">
      <a className="skip-link" href="#editor-panel">
        Skip to editor
      </a>
      <TopBar />
      <div className="workspace">
        <aside className={`panel panel-left${leftOpen ? ' is-open' : ''}`} aria-label="Elements">
          <ElementList />
        </aside>
        <main className="stage" aria-label="Website preview">
          <Preview />
        </main>
        <aside id="editor-panel" tabIndex={-1} className={`panel panel-right${rightOpen ? ' is-open' : ''}`} aria-label="Editor">
          <RightPanel />
        </aside>
        {(leftOpen || rightOpen) && (
          <div
            className="scrim"
            aria-hidden="true"
            onClick={() => {
              setLeftOpen(false);
              setRightOpen(false);
            }}
          />
        )}
      </div>
      <NotesDrawer />
      <ExportModal />
      <Toasts />
    </div>
  );
}
