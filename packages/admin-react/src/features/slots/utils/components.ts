import type { ComponentType } from 'react';

import type {
  AdminComponents,
  ComponentEntry,
  Override,
  SectionSlot,
  Slot,
} from '../slot.types.js';
import { allSections } from './sections.js';

type PropsOf<S> = S extends Slot<infer P> ? P : never;

/** Components by the plugins' keys. `component` isn't one: that's an override. */
type SectionsOf<S> =
  S extends SectionSlot<any, infer T> ? T & { component?: never } : never;

let lastId = 0;

/**
 * The app's own components, by the names in `slots`:
 *
 *   const components = defineComponents({ Button, CustomerCard }, {
 *     Button: MyButton,
 *     CustomerCard: {
 *       component: MyCustomerCard,
 *       getProps: async ({ customer }) => ({ rating: await fetchRating(customer.id) }),
 *     },
 *   });
 *
 * Plugins' components go in sections, by the app's keys for the plugins:
 *
 *   CustomerFormSection: { loyalty: LoyaltyFormSection },
 */
export function defineComponents<
  S extends Record<string, Slot>,
  C extends { [K in keyof S]?: unknown },
>(
  slots: S,
  overrides: {
    [K in keyof C]:
      | Override<K extends keyof S ? PropsOf<S[K]> : never, C[K]>
      | (K extends keyof S ? SectionsOf<S[K]> : never);
  },
): AdminComponents {
  const entries = Object.entries(overrides).map(([name, override]) => {
    const slot = slots[name];

    if (!slot) {
      throw new Error(`There's no component "${name}" to replace.`);
    }

    return [
      slot,
      toEntry(name, slot, override as Override<any, any> | Sections),
    ] as const;
  });

  return new Map(entries);
}

type Sections = Record<string, ComponentType<any>>;

function toEntry(
  name: string,
  slot: Slot,
  override: Override<any, any> | Sections,
): ComponentEntry {
  const id = ++lastId;

  if (isComponent(override)) {
    return { id, component: override };
  }

  if ('component' in override) {
    return {
      ...(override as Exclude<Override<any, any>, ComponentType<any>>),
      id,
    };
  }

  if (!isSectionSlot(slot)) {
    throw new Error(`"${name}" takes one component, not one for each plugin.`);
  }

  return { id, component: allSections(slot, override as Sections) };
}

/** `memo()` and `forwardRef()` components are objects. */
function isComponent(override: object): override is ComponentType<any> {
  return typeof override === 'function' || '$$typeof' in override;
}

function isSectionSlot(slot: Slot): slot is SectionSlot {
  return 'sectionProps' in slot;
}
