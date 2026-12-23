import type { RequestOf, ResponseOf, Route } from '@tradk/api';
import type { ComponentType } from 'react';

/** What's in the page's URL. */
export interface PageLocation {
  /** From its path: `/customers/:id`. */
  params: Record<string, string>;
  query: Record<string, string>;
}

/** An icon component, e.g. one of lucide-react's. */
export type NavIcon = ComponentType<{ className?: string }>;

interface PageBase {
  path: string;
  /**
   * Another path it's for, e.g. `/facets/:id` for the list at `/facets`, which then has the `id` in `transform` and
   * shows it in a `<SidePanelItem>`. The page stays as it is when going from one to the other.
   */
  itemPath?: string;
  /**
   * The path of the page that this one is under, if its own path doesn't say it: `/orders/1` for an email about the
   * order. It's then in the menu and the breadcrumbs as if it were there, and goes back to it.
   */
  parent?(location: PageLocation): string | undefined;
  /** Its place in the navigation. Without it the page is only linked to. */
  nav?: {
    /** Pages with the same section title are together. One of them gives the icon. */
    section: string | { title: string; icon?: NavIcon };
    title: string;
  };
}

type Input<R extends Route> =
  {} extends RequestOf<R>
    ? { input?(location: PageLocation): RequestOf<R> }
    : { input(location: PageLocation): RequestOf<R> };

/** For a list that shows more rows as asked: loads the next page of them. */
export interface MoreRows {
  load(): void;
  /** While the next page loads. */
  loading: boolean;
}

/** The names of a response's arrays. */
type RowsOf<T> = {
  [K in keyof T]: T[K] extends unknown[] ? K : never;
}[keyof T] &
  string;

export type SourcePage<R extends Route, P extends object> = PageBase & {
  /** The route that has the page's data. */
  source: R;
  /**
   * For a list, whose route takes `query.page` and says if it `hasMore`: the rows, which grow by a page each time
   * `more.load()` is called.
   */
  rows?: RowsOf<ResponseOf<R>>;
  /** The response as the component's props. `more` loads more `rows`, for a list. */
  transform(
    response: { data: ResponseOf<R>; more: MoreRows },
    location: PageLocation,
  ): P;
  component: ComponentType<NoInfer<P>>;
} & Input<R>;

export interface StaticPage extends PageBase {
  component: ComponentType;
}

/** A page as `<Admin>` renders it. */
export interface Page extends PageBase {
  source?: Route;
  rows?: string;
  input?(location: PageLocation): object;
  transform?(
    response: { data: any; more: MoreRows },
    location: PageLocation,
  ): object;
  component: ComponentType<any>;
}

/** By name, so an app can replace them: `{ ...shop.pages, customerList: definePage({ ... }) }`. */
export type Pages = Record<string, Page>;

export interface NavItem {
  path: string;
  title: string;
  active: boolean;
}

export interface NavSection {
  title: string;
  icon?: NavIcon;
  items: NavItem[];
}
