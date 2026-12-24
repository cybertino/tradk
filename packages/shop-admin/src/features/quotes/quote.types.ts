import type { Page, Slot } from '@tradk/admin-react';
import type { ResponseOf } from '@tradk/api';

import type { AnyAdminRoutes } from '../../contract.types.js';
import type { ShopAdminRoutes } from '../../routes.js';

/** A quote with its items. */
export type QuoteOf<R extends AnyAdminRoutes> = ResponseOf<R['getQuote']>;

/** A quote as the list has it, without its items. */
export type ListedQuoteOf<R extends AnyAdminRoutes> =
  ResponseOf<R['listQuotes']> extends { quotes: (infer Q)[] } ? Q : never;

/** What the shop's own components need. */
export type BaseQuote = QuoteOf<ShopAdminRoutes>;

export type BaseListedQuote = ListedQuoteOf<ShopAdminRoutes>;

/** The pages about quotes, and the components in them that an app can replace. */
export interface QuotePages<R extends AnyAdminRoutes> {
  pages: { quoteList: Page; quoteDetail: Page };
  slots: { QuoteCard: Slot<{ quote: ListedQuoteOf<R> }> };
}
