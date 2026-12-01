import { useMemo } from 'react';
import { useStore } from '../state/store';
import { resolveAll } from '../lib/theme';
import type { ThemeColors } from '../state/types';

export const useActiveTheme = (): ThemeColors => useStore((s) => s.themes[s.mode]);

export function useResolvedColors(theme?: ThemeColors): Record<string, string> {
  const active = useActiveTheme();
  const t = theme ?? active;
  return useMemo(() => resolveAll(t), [t]);
}
