import type { ComponentType } from 'react';

import type { SectionSlot } from '../slot.types.js';
import { defineSlot } from './slots.js';

/**
 * Makes a place for what apps and plugins add. It's empty until the app's
 * components have one for it, or one for each plugin. `sectionProps`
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

/** One component that shows those of all plugins, in their order in the app's components. */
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
