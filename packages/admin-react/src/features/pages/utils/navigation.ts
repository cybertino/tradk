import type { NavItem, NavSection, Pages } from '../page.types.js';

/** The pages that have a place in the navigation, in their order. */
export function navigationOf(pages: Pages, currentPath: string): NavSection[] {
  const sections = new Map<string, NavItem[]>();

  for (const { path, nav } of Object.values(pages)) {
    if (nav) {
      const active = currentPath === path || currentPath.startsWith(`${path}/`);

      sections.set(nav.section, [
        ...(sections.get(nav.section) ?? []),
        { path, title: nav.title, active },
      ]);
    }
  }

  return [...sections].map(([title, items]) => ({ title, items }));
}
