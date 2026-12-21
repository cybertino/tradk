import type { NavItem, NavSection, Pages } from '../page.types.js';

/** The pages that have a place in the navigation, in their order. */
export function navigationOf(pages: Pages, currentPath: string): NavSection[] {
  const sections = new Map<string, NavSection>();

  for (const { path, nav } of Object.values(pages)) {
    if (nav) {
      const { title, icon } =
        typeof nav.section === 'string' ? { title: nav.section } : nav.section;
      const active = currentPath === path || currentPath.startsWith(`${path}/`);
      const section = sections.get(title);

      sections.set(title, {
        title,
        icon: section?.icon ?? icon,
        items: [...(section?.items ?? []), { path, title: nav.title, active }],
      });
    }
  }

  return [...sections.values()];
}

/** Where the current page is in the navigation, or the page it's under: `/orders` for `/orders/1`. */
export function currentPlace(
  navigation: NavSection[],
): { section: NavSection; item: NavItem } | undefined {
  for (const section of navigation) {
    const item = section.items.find(({ active }) => active);

    if (item) {
      return { section, item };
    }
  }

  return undefined;
}

/** A section that is a page of its own, e.g. Customers: it's shown as the page, without folding. */
export function isSinglePage({ title, items }: NavSection): boolean {
  return items.length === 1 && items[0]!.title === title;
}
