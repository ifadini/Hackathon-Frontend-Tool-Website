import { useCallback, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent } from 'react';
import { Eye } from 'lucide-react';
import { useStore } from '../state/store';
import { resolveAll, SHADOW_OPACITY } from '../lib/theme';
import { cssVar, ELEMENT_BY_ID } from '../data/elements';
import { FONT_PAIRS } from '../data/fonts';
import { useActiveTheme } from '../hooks/useTheme';
import { useUi } from '../hooks/useUi';
import { useFontLink } from '../hooks/useFontLink';
import { useElementSize } from '../hooks/useElementSize';
import { MockSite } from './MockSite';
import { ColorBlindFilters } from './ColorBlindFilters';
import type { Device } from '../state/types';

const FRAME_WIDTH: Record<Device, number> = { desktop: 1280, tablet: 768, mobile: 375 };
const STAGE_PAD = 24;
const EDGE_PX = 6;

/** Nearest [data-el] under the pointer; near a node's edge, its data-el-edge (e.g. card border). */
function elementAt(e: MouseEvent): string | null {
  const node = (e.target as Element).closest('[data-el]');
  if (!node) return null;
  const edge = node.getAttribute('data-el-edge');
  if (edge) {
    const r = node.getBoundingClientRect();
    const d = Math.min(e.clientX - r.left, r.right - e.clientX, e.clientY - r.top, r.bottom - e.clientY);
    // Rect is in screen px (preview may be scaled down): keep the edge zone thin relative to the node.
    if (d <= Math.min(EDGE_PX, 0.15 * Math.min(r.width, r.height))) return edge;
  }
  return node.getAttribute('data-el');
}

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

export function Preview() {
  const theme = useActiveTheme();
  const previewRoles = useUi((s) => s.previewRoles);
  const device = useStore((s) => s.device);
  const mode = useStore((s) => s.mode);
  const radius = useStore((s) => s.radius);
  const fontPairId = useStore((s) => s.fontPairId);
  const cb = useStore((s) => s.colorBlindSim);
  const selected = useStore((s) => s.selectedElement);
  const hovered = useStore((s) => s.hoveredElement);
  const selectElement = useStore((s) => s.selectElement);

  const shown = useMemo(() => (previewRoles ? { ...theme, roles: previewRoles } : theme), [theme, previewRoles]);
  const colors = useMemo(() => resolveAll(shown), [shown]);
  const pair = useMemo(() => FONT_PAIRS.find((p) => p.id === fontPairId) ?? FONT_PAIRS[0], [fontPairId]);
  useFontLink(pair);

  const siteStyle = useMemo(() => {
    const st: Record<string, string> = {};
    for (const [id, hex] of Object.entries(colors)) st[cssVar(id)] = hex;
    st['--hero-grad-to'] = shown.heroGradientTo ?? colors['hero.bg'];
    st['--ps-radius'] = `${radius}px`;
    st['--ps-shadow-sm'] = `${SHADOW_OPACITY[mode].sm}%`;
    st['--ps-shadow-lg'] = `${SHADOW_OPACITY[mode].lg}%`;
    if (pair) {
      st['--ps-font-heading'] = pair.heading;
      st['--ps-font-body'] = pair.body;
    }
    if (cb !== 'none') st.filter = `url(#ps-cb-${cb})`;
    return st as CSSProperties;
  }, [colors, shown.heroGradientTo, radius, pair, cb, mode]);

  // --- scaling -------------------------------------------------------------
  const stageRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const sizerRef = useRef<HTMLDivElement>(null);
  const stage = useElementSize(stageRef);
  const frame = useElementSize(frameRef);
  const frameW = FRAME_WIDTH[device];
  const avail = Math.max(0, stage.width - STAGE_PAD * 2);
  const scale = avail > 0 ? Math.min(1, avail / frameW) : 1;

  // --- overlays ------------------------------------------------------------
  const [pointerEl, setPointerEl] = useState<string | null>(null);
  const [boxes, setBoxes] = useState<{ sel: Box[]; hov: Box[]; ptr: Box[] }>({ sel: [], hov: [], ptr: [] });

  const measure = useCallback(() => {
    const sizer = sizerRef.current;
    const fr = frameRef.current;
    if (!sizer || !fr) return;
    const base = sizer.getBoundingClientRect();
    const rectsFor = (id: string | null): Box[] => {
      if (!id) return [];
      return Array.from(fr.querySelectorAll(`[data-el="${CSS.escape(id)}"]`))
        .map((n) => n.getBoundingClientRect())
        .filter((r) => r.width > 0 && r.height > 0)
        .map((r) => ({ left: r.left - base.left, top: r.top - base.top, width: r.width, height: r.height }));
    };
    setBoxes({
      sel: rectsFor(selected),
      hov: hovered && hovered !== selected ? rectsFor(hovered) : [],
      ptr: pointerEl && pointerEl !== selected && pointerEl !== hovered ? rectsFor(pointerEl) : [],
    });
  }, [selected, hovered, pointerEl]);

  useLayoutEffect(() => {
    measure();
  }, [measure, scale, device, radius, pair, frame.height, frame.width, mode]);

  // Scroll the selected element into view when it was chosen outside the preview (e.g. list, contrast panel)
  const lastClickInPreview = useRef(false);
  useLayoutEffect(() => {
    if (!selected) return;
    if (lastClickInPreview.current) {
      lastClickInPreview.current = false;
      return;
    }
    const node = frameRef.current?.querySelector(`[data-el="${CSS.escape(selected)}"]`);
    const st = stageRef.current;
    if (!node || !st) return;
    const r = node.getBoundingClientRect();
    const sr = st.getBoundingClientRect();
    if (r.top < sr.top || r.bottom > sr.bottom) {
      st.scrollTo({ top: st.scrollTop + (r.top - sr.top) - sr.height / 3, behavior: 'smooth' });
    }
  }, [selected]);

  const onClick = (e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const id = elementAt(e);
    if (id) {
      lastClickInPreview.current = true;
      selectElement(id);
    }
  };

  const onMouseMove = (e: MouseEvent) => {
    const id = elementAt(e);
    if (id !== pointerEl) setPointerEl(id);
  };

  const selDef = selected ? ELEMENT_BY_ID[selected] : undefined;
  const firstSel = boxes.sel[0];

  return (
    <div
      className="preview-stage"
      ref={stageRef}
      onClick={(e) => {
        if (e.target === e.currentTarget) selectElement(null);
      }}
    >
      <ColorBlindFilters />
      <div className="preview-status" aria-live="polite">
        {previewRoles && (
          <span className="chip chip-accent">
            <Eye size={14} /> Previewing palette
          </span>
        )}
        {cb !== 'none' && <span className="chip">Simulating {cb}</span>}
        <span className="chip chip-muted">
          {frameW}px · {Math.round(scale * 100)}%
        </span>
      </div>
      <div
        className="preview-sizer"
        ref={sizerRef}
        style={{ width: frameW * scale, height: frame.height * scale || undefined }}
      >
        <div
          className="preview-frame"
          ref={frameRef}
          style={{ width: frameW, transform: scale < 1 ? `scale(${scale})` : undefined }}
          onClickCapture={onClick}
          onSubmitCapture={(e) => e.preventDefault()}
          onMouseMove={onMouseMove}
          onMouseLeave={() => setPointerEl(null)}
        >
          <div className="site" data-device={device} data-mode={mode} style={siteStyle}>
            <MockSite device={device} />
          </div>
        </div>
        <div className="preview-overlays" aria-hidden="true">
          {boxes.ptr.map((b, i) => (
            <div key={`p${i}`} className="ov ov-pointer" style={b} />
          ))}
          {boxes.hov.map((b, i) => (
            <div key={`h${i}`} className="ov ov-hover" style={b} />
          ))}
          {boxes.sel.map((b, i) => (
            <div key={`s${i}`} className="ov ov-selected" style={b} />
          ))}
          {firstSel && selDef && (
            <div
              className="ov-tip"
              style={{
                left: Math.max(0, firstSel.left),
                top: firstSel.top > 30 ? firstSel.top - 28 : firstSel.top + firstSel.height + 6,
              }}
            >
              <span className="ov-tip-swatch" style={{ background: colors[selDef.id] }} />
              {selDef.label}
              <code>{colors[selDef.id]}</code>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
