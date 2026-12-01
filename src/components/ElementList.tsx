import { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Link2, Search } from 'lucide-react';
import { useStore } from '../state/store';
import { ELEMENTS, ELEMENT_GROUPS } from '../data/elements';
import { useActiveTheme, useResolvedColors } from '../hooks/useTheme';
import { useUi } from '../hooks/useUi';

export function ElementList() {
  const theme = useActiveTheme();
  const colors = useResolvedColors();
  const selected = useStore((s) => s.selectedElement);
  const selectElement = useStore((s) => s.selectElement);
  const hoverElement = useStore((s) => s.hoverElement);
  const setRightTab = useUi((s) => s.setRightTab);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? ELEMENTS.filter((e) => e.label.toLowerCase().includes(q) || e.id.includes(q)) : ELEMENTS;
  }, [query]);

  return (
    <div className="element-list">
      <div className="panel-head">
        <h2 className="panel-title">Elements</h2>
        <span className="muted small">{ELEMENTS.length}</span>
      </div>
      <div className="search">
        <Search size={14} aria-hidden="true" />
        <label className="sr-only" htmlFor="el-search">
          Filter elements
        </label>
        <input id="el-search" className="input input-sm" placeholder="Filter elements…" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      <div className="panel-scroll" onMouseLeave={() => hoverElement(null)}>
        {ELEMENT_GROUPS.map((group) => {
          const items = filtered.filter((e) => e.group === group);
          if (items.length === 0) return null;
          const isCollapsed = !query && collapsed[group];
          return (
            <section key={group} className="el-group">
              <button
                type="button"
                className="el-group-toggle"
                aria-expanded={!isCollapsed}
                onClick={() => setCollapsed((c) => ({ ...c, [group]: !c[group] }))}
              >
                {isCollapsed ? <ChevronRight size={14} /> : <ChevronDown size={14} />}
                <span>{group}</span>
                <span className="el-group-swatches" aria-hidden="true">
                  {items.slice(0, 5).map((e) => (
                    <span key={e.id} style={{ background: colors[e.id] }} />
                  ))}
                </span>
              </button>
              {!isCollapsed && (
                <ul className="el-rows">
                  {items.map((e) => {
                    const role = theme.elements[e.id]?.role ?? null;
                    const hex = colors[e.id];
                    return (
                      <li key={e.id}>
                        <button
                          type="button"
                          className={`el-row${selected === e.id ? ' is-selected' : ''}`}
                          aria-current={selected === e.id ? 'true' : undefined}
                          onClick={() => {
                            selectElement(e.id);
                            setRightTab('color');
                          }}
                          onMouseEnter={() => hoverElement(e.id)}
                          onFocus={() => hoverElement(e.id)}
                          onBlur={() => hoverElement(null)}
                        >
                          <span className="swatch" style={{ background: hex }} aria-hidden="true" />
                          <span className="el-label">{e.label}</span>
                          {role && (
                            <span className="el-link" title={`Linked to role “${role}”`}>
                              <Link2 size={12} aria-label={`linked to ${role}`} />
                            </span>
                          )}
                          <code className="el-hex">{hex}</code>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          );
        })}
        {filtered.length === 0 && <p className="empty">No elements match “{query}”.</p>}
      </div>
    </div>
  );
}
