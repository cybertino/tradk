import type { ComponentType } from 'react';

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
export interface ComponentEntry {
  /** Tells entries apart in the cache. */
  id: number;
  component: ComponentType<any>;
  loading?: ComponentType<any>;
  getProps?(props: object): object | Promise<object>;
  getBatchProps?(all: object[]): Promise<(props: object) => object>;
}

export type AdminComponents = ReadonlyMap<Slot, ComponentEntry>;

/** What a plugin's section on a page gets: the plugin's own data, whatever key the app gave it. */
export interface PluginSectionProps<TValue> {
  value: TValue;
}

/** What a plugin's section in a form gets. It's saved with the form. */
export interface PluginFormSectionProps<
  TValue,
  TChanges = TValue,
> extends PluginSectionProps<TValue> {
  /** With what was changed, but isn't saved yet. */
  value: TValue;
  /** Adds changes to those there are. */
  onChange(changes: TChanges): void;
}
