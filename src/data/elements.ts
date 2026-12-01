import type { ElementDef, Mode, RoleId } from '../state/types';

// Every recolourable element in the preview. Order = display order in the left panel.
export const ELEMENTS: ElementDef[] = [
  // Global
  { id: 'page.bg', label: 'Page background', group: 'Global', kind: 'background', defaultRole: 'background' },
  { id: 'surface.bg', label: 'Surface', group: 'Global', kind: 'background', defaultRole: 'surface' },
  { id: 'divider', label: 'Border / divider', group: 'Global', kind: 'border', defaultRole: 'border' },
  { id: 'shadow', label: 'Shadow tint', group: 'Global', kind: 'fill', defaultRole: 'text', darkDefaultRole: 'background' },

  // Navbar
  { id: 'navbar.bg', label: 'Navbar background', group: 'Navbar', kind: 'background', defaultRole: 'surface' },
  { id: 'navbar.logo', label: 'Logo', group: 'Navbar', kind: 'text', defaultRole: 'primary', contrastAgainst: 'navbar.bg' },
  { id: 'navbar.link', label: 'Nav links', group: 'Navbar', kind: 'text', defaultRole: 'text', contrastAgainst: 'navbar.bg' },
  { id: 'navbar.linkHover', label: 'Nav link hover', group: 'Navbar', kind: 'text', defaultRole: 'primary', contrastAgainst: 'navbar.bg' },
  { id: 'navbar.linkActive', label: 'Active nav link', group: 'Navbar', kind: 'text', defaultRole: 'primary', contrastAgainst: 'navbar.bg' },
  { id: 'navbar.cta.bg', label: 'Navbar CTA background', group: 'Navbar', kind: 'background', defaultRole: 'primary' },
  { id: 'navbar.cta.text', label: 'Navbar CTA text', group: 'Navbar', kind: 'text', defaultRole: 'surface', contrastAgainst: 'navbar.cta.bg' },

  // Hero
  { id: 'hero.bg', label: 'Hero background', group: 'Hero', kind: 'background', defaultRole: 'background' },
  { id: 'hero.headline', label: 'Hero headline', group: 'Hero', kind: 'text', defaultRole: 'text', contrastAgainst: 'hero.bg' },
  { id: 'hero.subtitle', label: 'Hero subtitle', group: 'Hero', kind: 'text', defaultRole: 'muted', contrastAgainst: 'hero.bg' },
  { id: 'hero.primary.bg', label: 'Primary button', group: 'Hero', kind: 'background', defaultRole: 'primary' },
  { id: 'hero.primary.text', label: 'Primary button text', group: 'Hero', kind: 'text', defaultRole: 'surface', contrastAgainst: 'hero.primary.bg' },
  { id: 'hero.secondary.bg', label: 'Secondary button', group: 'Hero', kind: 'background', defaultRole: 'secondary' },
  { id: 'hero.secondary.text', label: 'Secondary button text', group: 'Hero', kind: 'text', defaultRole: 'surface', contrastAgainst: 'hero.secondary.bg' },

  // Cards
  { id: 'card.bg', label: 'Card background', group: 'Cards', kind: 'background', defaultRole: 'surface' },
  { id: 'card.border', label: 'Card border', group: 'Cards', kind: 'border', defaultRole: 'border' },
  { id: 'card.icon', label: 'Card icon', group: 'Cards', kind: 'icon', defaultRole: 'accent', contrastAgainst: 'card.bg' },
  { id: 'card.title', label: 'Card title', group: 'Cards', kind: 'text', defaultRole: 'text', contrastAgainst: 'card.bg' },
  { id: 'card.body', label: 'Card body text', group: 'Cards', kind: 'text', defaultRole: 'muted', contrastAgainst: 'card.bg' },

  // Content
  { id: 'content.h1', label: 'Heading H1', group: 'Content', kind: 'text', defaultRole: 'text', contrastAgainst: 'page.bg' },
  { id: 'content.h2', label: 'Heading H2', group: 'Content', kind: 'text', defaultRole: 'text', contrastAgainst: 'page.bg' },
  { id: 'content.h3', label: 'Heading H3', group: 'Content', kind: 'text', defaultRole: 'primary', contrastAgainst: 'page.bg' },
  { id: 'content.text', label: 'Paragraph text', group: 'Content', kind: 'text', defaultRole: 'text', contrastAgainst: 'page.bg' },
  { id: 'content.muted', label: 'Muted text', group: 'Content', kind: 'text', defaultRole: 'muted', contrastAgainst: 'page.bg' },
  { id: 'content.link', label: 'Links', group: 'Content', kind: 'text', defaultRole: 'primary', contrastAgainst: 'page.bg' },
  { id: 'quote.bg', label: 'Quote background', group: 'Content', kind: 'background', defaultRole: 'surface' },
  { id: 'quote.border', label: 'Quote accent bar', group: 'Content', kind: 'border', defaultRole: 'accent' },
  { id: 'quote.text', label: 'Quote text', group: 'Content', kind: 'text', defaultRole: 'text', contrastAgainst: 'quote.bg' },

  // Form
  { id: 'form.label', label: 'Input label', group: 'Form', kind: 'text', defaultRole: 'text', contrastAgainst: 'surface.bg' },
  { id: 'input.bg', label: 'Input background', group: 'Form', kind: 'background', defaultRole: 'background' },
  { id: 'input.border', label: 'Input border', group: 'Form', kind: 'border', defaultRole: 'border' },
  { id: 'input.text', label: 'Input text', group: 'Form', kind: 'text', defaultRole: 'text', contrastAgainst: 'input.bg' },
  { id: 'input.placeholder', label: 'Placeholder', group: 'Form', kind: 'text', defaultRole: 'muted', contrastAgainst: 'input.bg' },
  { id: 'input.focus', label: 'Focus ring', group: 'Form', kind: 'border', defaultRole: 'primary' },
  { id: 'form.error', label: 'Error state', group: 'Form', kind: 'text', defaultRole: 'error', contrastAgainst: 'surface.bg' },
  { id: 'form.success', label: 'Success state', group: 'Form', kind: 'text', defaultRole: 'success', contrastAgainst: 'surface.bg' },

  // Alerts / badges
  { id: 'alert.success', label: 'Success alert', group: 'Alerts', kind: 'fill', defaultRole: 'success' },
  { id: 'alert.warning', label: 'Warning alert', group: 'Alerts', kind: 'fill', defaultRole: 'warning' },
  { id: 'alert.error', label: 'Error alert', group: 'Alerts', kind: 'fill', defaultRole: 'error' },
  { id: 'alert.info', label: 'Info alert', group: 'Alerts', kind: 'fill', defaultRole: 'info' },

  // Footer
  { id: 'footer.bg', label: 'Footer background', group: 'Footer', kind: 'background', defaultRole: 'text', darkDefaultRole: 'surface' },
  { id: 'footer.text', label: 'Footer text', group: 'Footer', kind: 'text', defaultRole: 'border', darkDefaultRole: 'muted', contrastAgainst: 'footer.bg' },
  { id: 'footer.link', label: 'Footer links', group: 'Footer', kind: 'text', defaultRole: 'surface', darkDefaultRole: 'text', contrastAgainst: 'footer.bg' },
  { id: 'footer.divider', label: 'Footer divider', group: 'Footer', kind: 'border', defaultRole: 'muted', darkDefaultRole: 'border' },
];

export const ELEMENT_BY_ID: Record<string, ElementDef> = Object.fromEntries(
  ELEMENTS.map((e) => [e.id, e]),
);

export const ELEMENT_GROUPS = [
  'Global',
  'Navbar',
  'Hero',
  'Cards',
  'Content',
  'Form',
  'Alerts',
  'Footer',
] as const;

/** CSS custom property name used by the preview for an element. */
export const cssVar = (id: string) => `--el-${id.replace(/\./g, '-')}`;

/** Default role of an element in a mode (dark mode may differ, e.g. footer, shadow). */
export const defaultRoleOf = (def: ElementDef, mode: Mode): RoleId =>
  mode === 'dark' && def.darkDefaultRole ? def.darkDefaultRole : def.defaultRole;
