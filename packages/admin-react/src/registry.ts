import type { ComponentType } from 'react';

import { allSections } from './sections.js';

/** A component that an app can replace: `defineSlot()`. */
export interface Slot<P extends object = any> {
  (props: P): React.ReactNode;
  displayName?: string;
}

/** A place to which each plugin can add a component: `defineSectionSlot()`. `S` has their types, by the plugin's key. */
export interface SectionSlot<
  P extends object = any,
  S extends object = any,
> extends Slot<P> {
  sectionProps(props: P, key: string): object;
  /** Only for its type. */
  sections?: S;
}

type PropsOf<S> = S extends Slot<infer P> ? P : never;

/** Components by the plugins' keys. `component` isn't one: that's an override. */
type SectionsOf<S> =
  S extends SectionSlot<any, infer T> ? T & { component?: never } : never;

/** The component's props that the slot doesn't have, or has with another type. */
type MissingKeys<P, C> = {
  [K in keyof C]-?: K extends keyof P
    ? P[K] extends C[K]
      ? never
      : K
    : {} extends Pick<C, K>
      ? never
      : K;
}[keyof C];

/** What has to be added to the slot's props `P` for a component with the props `C`. It may change others too. */
type Added<P, C> = Pick<C, MissingKeys<P, C>> & Partial<C>;

interface Replacement<P, C> {
  component: ComponentType<C>;
  /** Shown while the added props load. */
  loading?: ComponentType<P>;
}

interface WithGetProps<P, C> extends Replacement<P, C> {
  /** Returns the props to add. May be async. */
  getProps(props: P): NoInfer<Added<P, C>> | Promise<NoInfer<Added<P, C>>>;
  getBatchProps?: never;
}

interface WithGetBatchProps<P, C> extends Replacement<P, C> {
  /**
   * Called once for all components that appear together, with the props of
   * each; returns a function that gives each one the props to add.
   */
  getBatchProps(all: P[]): Promise<(props: P) => NoInfer<Added<P, C>>>;
  getProps?: never;
}

/** A component with the slot's props `P`, or one with other props `C` and how to get them. */
export type Override<P extends object, C> =
  ComponentType<P> | WithGetProps<P, C> | WithGetBatchProps<P, C>;

/** An override as `defineSlot()` uses it. */
export interface RegistryEntry {
  /** Tells entries apart in the cache. */
  id: number;
  component: ComponentType<any>;
  loading?: ComponentType<any>;
  getProps?(props: object): object | Promise<object>;
  getBatchProps?(all: object[]): Promise<(props: object) => object>;
}

export type Registry = ReadonlyMap<Slot, RegistryEntry>;

let lastId = 0;

/**
 * The app's own components, by the names in `slots`:
 *
 *   const registry = defineRegistry({ Button, CustomerCard }, {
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
export function defineRegistry<
  S extends Record<string, Slot>,
  C extends { [K in keyof S]?: unknown },
>(
  slots: S,
  overrides: {
    [K in keyof C]:
      | Override<K extends keyof S ? PropsOf<S[K]> : never, C[K]>
      | (K extends keyof S ? SectionsOf<S[K]> : never);
  },
): Registry {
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
): RegistryEntry {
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
