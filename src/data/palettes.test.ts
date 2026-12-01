import { describe, expect, it } from 'vitest';
import { ROLE_IDS } from '../state/types';
import { contrastRatio, isValidHex, normalizeHex } from '../lib/color';
import { allRolePairs } from '../lib/harmony';
import { contrastIssues, defaultTheme } from '../lib/theme';
import { BUILT_IN_PALETTES } from './palettes';

describe('built-in palettes', () => {
  it('has at least 12 palettes with unique ids and names', () => {
    expect(BUILT_IN_PALETTES.length).toBeGreaterThanOrEqual(12);
    expect(new Set(BUILT_IN_PALETTES.map((p) => p.id)).size).toBe(BUILT_IN_PALETTES.length);
    expect(new Set(BUILT_IN_PALETTES.map((p) => p.name)).size).toBe(BUILT_IN_PALETTES.length);
  });

  for (const p of BUILT_IN_PALETTES) {
    for (const mode of ['light', 'dark'] as const) {
      describe(`${p.name} (${mode})`, () => {
        const roles = p[mode];

        it('defines every role as a normalised hex', () => {
          for (const r of ROLE_IDS) {
            expect(isValidHex(roles[r])).toBe(true);
            expect(normalizeHex(roles[r])).toBe(roles[r]);
          }
        });

        it('has no element contrast issues with default links', () => {
          expect(contrastIssues(defaultTheme(roles))).toEqual([]);
        });

        it('meets every role-pair requirement', () => {
          for (const pair of allRolePairs()) {
            const ratio = contrastRatio(roles[pair.fg], roles[pair.bg]);
            expect(ratio, `${pair.fg} vs ${pair.bg}`).toBeGreaterThanOrEqual(pair.target);
          }
        });
      });
    }
  }
});
