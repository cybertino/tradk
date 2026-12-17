import type {
  PluginFormSectionProps,
  PluginSectionProps,
} from '@tradk/admin-react';

import type { FormSectionProps } from '../contract.types.js';

type ByPlugin = Record<string, object | undefined>;

/** A plugin's columns in a row of the shop. */
export function pluginSectionProps(
  row: object,
  key: string,
): PluginSectionProps<object | undefined> {
  return { value: (row as ByPlugin)[key] };
}

/** A plugin's part of a form: its columns with their changes, which are sent under its key. */
export function pluginFormSectionProps(
  row: object,
  { changes, onChange }: FormSectionProps<object>,
  key: string,
): PluginFormSectionProps<object> {
  const changed = (changes as ByPlugin)[key];

  return {
    value: { ...(row as ByPlugin)[key], ...changed },
    onChange: (more) => onChange({ [key]: { ...changed, ...more } }),
  };
}
