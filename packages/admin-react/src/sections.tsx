import type { ComponentType } from 'react';

import type { SectionSlot } from './registry.js';
import { defineSlot } from './slot.js';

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

/**
 * Makes a place for what apps and plugins add. It's empty until the app's
 * registry has one component for it, or one for each plugin. `sectionProps`
 * returns the props for a plugin's component, by the app's key for the plugin.
 */
export function defineSectionSlot<P extends object>(
  name: string,
  sectionProps: (props: P, key: string) => object,
): SectionSlot<P> {
  return Object.assign(
    defineSlot<P>(name, () => null),
    { sectionProps },
  );
}

/** One component that shows those of all plugins, in their order in the registry. */
export function allSections(
  slot: SectionSlot,
  sections: Record<string, ComponentType<any>>,
): ComponentType<object> {
  const entries = Object.entries(sections);

  return (props) =>
    entries.map(([key, Section]) => (
      <Section key={key} {...slot.sectionProps(props, key)} />
    ));
}
