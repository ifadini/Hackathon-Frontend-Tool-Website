import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BUILT_IN_PALETTES } from '../data/palettes';
import { contrastIssues } from '../lib/theme';
import { contrastRatio } from '../lib/color';
import { defaultPersisted, resetHistoryCoalescing, sanitizePersisted, useStore } from './store';

const s = () => useStore.getState();
const last = () => s().palettes[s().palettes.length - 1];

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));
  resetHistoryCoalescing();
  useStore.setState({ ...defaultPersisted(), selectedElement: null, selectedRole: null, hoveredElement: null, past: [], future: [] });
});
afterEach(() => vi.useRealTimers());

const step = (ms = 1000) => vi.advanceTimersByTime(ms);

describe('initial state', () => {
  it('uses the first built-in palette and documented defaults', () => {
    const st = s();
    expect(st.projectName).toBe('Untitled project');
    expect(st.mode).toBe('light');
    expect(st.device).toBe('desktop');
    expect(st.harmony).toBe('random');
    expect(st.radius).toBe(8);
    expect(Object.values(st.locks).every((v) => v === false)).toBe(true);
    expect(st.themes.light.roles).toEqual(BUILT_IN_PALETTES[0].light);
    expect(st.palettes.length).toBe(BUILT_IN_PALETTES.length);
  });
});

describe('editing + undo/redo', () => {
  it('setElementColor unlinks, records recent, and is undoable', () => {
    s().setElementColor('navbar.bg', '#ABC');
    expect(s().themes.light.elements['navbar.bg']).toEqual({ role: null, value: '#aabbcc' });
    expect(s().recentColors[0]).toBe('#aabbcc');
    s().undo();
    expect(s().themes.light.elements['navbar.bg'].role).toBe('surface');
    s().redo();
    expect(s().themes.light.elements['navbar.bg'].value).toBe('#aabbcc');
  });

  it('coalesces rapid edits to the same target into one step', () => {
    s().setRoleColor('primary', '#111111');
    step(100);
    s().setRoleColor('primary', '#222222');
    step(100);
    s().setRoleColor('primary', '#333333');
    expect(s().past).toHaveLength(1);
    step(500);
    s().setRoleColor('primary', '#444444');
    expect(s().past).toHaveLength(2);
    step(100);
    s().setRoleColor('accent', '#555555');
    expect(s().past).toHaveLength(3);
    s().undo();
    s().undo();
    expect(s().themes.light.roles.primary).toBe('#333333');
    s().undo();
    expect(s().themes.light.roles.primary).toBe(BUILT_IN_PALETTES[0].light.primary);
  });

  it('a new edit clears the redo stack', () => {
    s().setRadius(4);
    step();
    s().undo();
    expect(s().future).toHaveLength(1);
    s().setRadius(16);
    expect(s().future).toHaveLength(0);
  });

  it('caps history at 100', () => {
    for (let i = 0; i < 130; i++) {
      s().setRadius(i % 24);
      step();
    }
    expect(s().past.length).toBe(100);
  });

  it('linkElement re-links an element', () => {
    s().setElementColor('hero.bg', '#123456');
    step();
    s().linkElement('hero.bg', 'accent');
    expect(s().themes.light.elements['hero.bg'].role).toBe('accent');
  });

  it('edits only the active mode', () => {
    s().setMode('dark');
    s().setRoleColor('text', '#fafafa');
    expect(s().themes.dark.roles.text).toBe('#fafafa');
    expect(s().themes.light.roles.text).toBe(BUILT_IN_PALETTES[0].light.text);
  });

  it('ignores invalid hex input', () => {
    s().setRoleColor('primary', 'nope');
    expect(s().past).toHaveLength(0);
  });
});

describe('generation & palettes', () => {
  it('randomize produces AA-safe themes for both modes and respects locks', () => {
    s().toggleLock('primary');
    const locked = s().themes.light.roles.primary;
    for (let i = 0; i < 10; i++) {
      s().randomize();
      step();
      expect(s().themes.light.roles.primary).toBe(locked);
      expect(contrastIssues(s().themes.light)).toEqual([]);
      expect(contrastIssues(s().themes.dark)).toEqual([]);
    }
  });

  it('applyPalette keeps element overrides', () => {
    s().setElementColor('footer.bg', '#000001');
    step();
    s().applyPalette(BUILT_IN_PALETTES[3].id);
    expect(s().themes.dark.roles).toEqual(BUILT_IN_PALETTES[3].dark);
    expect(s().themes.light.elements['footer.bg'].value).toBe('#000001');
  });

  it('save / duplicate / update / delete / favourite', () => {
    s().saveCurrentAsPalette('Mine');
    const mine = last();
    expect(mine.builtIn).toBe(false);
    s().duplicatePalette(mine.id);
    expect(last().name).toBe('Mine (copy)');
    s().updatePalette(mine.id, { name: 'Renamed' });
    expect(s().palettes.find((p) => p.id === mine.id)!.name).toBe('Renamed');
    s().deletePalette(BUILT_IN_PALETTES[0].id);
    expect(s().palettes.some((p) => p.id === BUILT_IN_PALETTES[0].id)).toBe(true);
    s().deletePalette(mine.id);
    expect(s().palettes.some((p) => p.id === mine.id)).toBe(false);
    s().toggleFavorite(BUILT_IN_PALETTES[1].id);
    expect(s().palettes.find((p) => p.id === BUILT_IN_PALETTES[1].id)!.favorite).toBe(true);
  });

  it('importPalettes accepts array or {palettes}, assigns ids, rejects bad data', () => {
    const src = { ...BUILT_IN_PALETTES[2], name: 'Imported' };
    const before = s().palettes.length;
    expect(s().importPalettes(JSON.stringify([src]))).toEqual({ ok: true, count: 1 });
    expect(s().importPalettes(JSON.stringify({ palettes: [src, src] }))).toEqual({ ok: true, count: 2 });
    const added = s().palettes.slice(before);
    expect(added).toHaveLength(3);
    expect(added.every((p) => !p.builtIn && p.id !== src.id)).toBe(true);
    expect(s().importPalettes('{oops').ok).toBe(false);
    expect(s().importPalettes(JSON.stringify([{ name: 'x', light: { primary: 'zzz' } }])).ok).toBe(false);
  });

  it('createPaletteFromHexList parses, needs ≥3, fills roles', () => {
    expect(s().createPaletteFromHexList('Two', '#fff #000').ok).toBe(false);
    expect(s().createPaletteFromHexList('Bad', '#fff #000 #xyz').ok).toBe(false);
    const res = s().createPaletteFromHexList('Trio', '#0f766e, 7c2d12\nca8a04');
    expect(res.ok).toBe(true);
    const p = last();
    expect(p.light.primary).toBe('#0f766e');
    expect(p.light.secondary).toBe('#7c2d12');
    expect(contrastRatio(p.dark.text, p.dark.background)).toBeGreaterThanOrEqual(4.5);
  });

  it('fixContrast fixes a failing element', () => {
    s().setElementColor('hero.headline', '#eeeeee');
    step();
    s().fixContrast('hero.headline');
    expect(contrastIssues(s().themes.light).map((i) => i.elementId)).not.toContain('hero.headline');
    expect(s().themes.light.elements['hero.headline'].role).toBeNull();
  });
});

describe('recents, links, notes', () => {
  it('pushRecent dedupes, newest first, max 12', () => {
    for (let i = 0; i < 15; i++) s().pushRecent(`#0000${(i + 16).toString(16)}`);
    s().pushRecent('#000011');
    expect(s().recentColors).toHaveLength(12);
    expect(s().recentColors[0]).toBe('#000011');
    expect(new Set(s().recentColors).size).toBe(12);
  });

  it('links: add validates, update, move, remove', () => {
    expect(s().addLink('javascript:alert(1)').ok).toBe(false);
    expect(s().addLink('example.com', 'Ex').ok).toBe(true);
    expect(s().addLink('https://b.com').ok).toBe(true);
    const [a, b] = s().links;
    expect(a.url).toBe('https://example.com/');
    s().moveLink(b.id, -1);
    expect(s().links[0].id).toBe(b.id);
    s().updateLink(a.id, { note: 'nice', url: 'javascript:x' });
    const updated = s().links.find((l) => l.id === a.id)!;
    expect(updated.note).toBe('nice');
    expect(updated.url).toBe('https://example.com/');
    s().removeLink(a.id);
    expect(s().links).toHaveLength(1);
  });
});

describe('reset & session', () => {
  it('reset restores design + name but keeps palettes, notes and links', () => {
    s().setProjectName('X');
    s().setNotes('keep me');
    s().addLink('example.com');
    s().saveCurrentAsPalette('Keep');
    s().setRadius(20);
    s().reset();
    expect(s().projectName).toBe('Untitled project');
    expect(s().radius).toBe(8);
    expect(s().notes).toBe('keep me');
    expect(s().links).toHaveLength(1);
    expect(s().palettes.some((p) => p.name === 'Keep')).toBe(true);
  });

  it('export/import session round-trips', () => {
    s().setProjectName('Roundtrip');
    s().setElementColor('navbar.bg', '#123456');
    s().setNotes('hello');
    const json = s().exportSession();
    const parsed = JSON.parse(json);
    expect(parsed.app).toBe('palette-studio');
    expect(parsed.version).toBe(1);
    expect(parsed.past).toBeUndefined();

    useStore.setState(defaultPersisted());
    expect(s().importSession(json)).toEqual({ ok: true });
    expect(s().projectName).toBe('Roundtrip');
    expect(s().notes).toBe('hello');
    expect(s().themes.light.elements['navbar.bg']).toEqual({ role: null, value: '#123456' });
  });

  it('import rejects foreign or broken files', () => {
    expect(s().importSession('nope').ok).toBe(false);
    expect(s().importSession('{"app":"other"}').ok).toBe(false);
    expect(s().importSession('{"app":"palette-studio","version":1,"themes":{}}').ok).toBe(false);
  });
});

describe('sanitizePersisted', () => {
  it('falls back to defaults on garbage and always includes built-ins', () => {
    expect(sanitizePersisted(null).projectName).toBe('Untitled project');
    const out = sanitizePersisted({
      radius: 999,
      mode: 'purple',
      palettes: [{ id: BUILT_IN_PALETTES[0].id, favorite: true, light: BUILT_IN_PALETTES[0].light }, 'junk'],
      recentColors: ['#ABC', 'nope', '#aabbcc'],
      themes: { light: { roles: { primary: 'x' } } },
    });
    expect(out.radius).toBe(24);
    expect(out.mode).toBe('light');
    expect(out.palettes).toHaveLength(BUILT_IN_PALETTES.length);
    expect(out.palettes[0].favorite).toBe(true);
    expect(out.recentColors).toEqual(['#aabbcc']);
    expect(out.themes.light.roles).toEqual(BUILT_IN_PALETTES[0].light);
  });
});
