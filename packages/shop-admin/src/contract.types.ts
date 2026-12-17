import type {
  PluginFormSectionProps,
  PluginSectionProps,
} from '@tradk/admin-react';
import type { RequestOf, Route } from '@tradk/api';
import type { ComponentType } from 'react';

import type { ShopAdminRoutes } from './routes.js';

/** The app's contract: the shop's routes, whatever its plugins are. */
export type AnyAdminRoutes = { [K in keyof ShopAdminRoutes]: Route };

/** What a route takes as its body. */
export type BodyOf<R extends Route> =
  RequestOf<R> extends { body?: infer B } ? NonNullable<B> : never;

/** For a section in a form, e.g. with a plugin's fields. It's saved with the form. */
export interface FormSectionProps<TChanges> {
  /** What was changed, but isn't saved yet. */
  changes: TChanges;
  /** Adds changes to those there are. */
  onChange(changes: TChanges): void;
}

/** Plugins' components in a page about `TRow`, by the keys it has besides those of the shop's `TBase`. */
export type PluginSections<TRow, TBase> = {
  [K in Exclude<keyof TRow, keyof TBase>]?: ComponentType<
    PluginSectionProps<TRow[K]>
  >;
};

/** Plugins' components in a form, for those whose data the contract lets change. */
export type PluginFormSections<TRow, TChanges, TBaseChanges> = {
  [
    K in Exclude<keyof TChanges, keyof TBaseChanges> & keyof TRow
  ]?: ComponentType<PluginFormSectionProps<TRow[K], NonNullable<TChanges[K]>>>;
};
