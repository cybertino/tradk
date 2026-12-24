import {
  definePage,
  defineSlot,
  ListPage,
  listQueryOf,
  type Slot,
} from '@tradk/admin-react';

import type { AnyAdminRoutes } from '../../contract.types.js';
import type { ShopAdminRoutes } from '../../routes.js';
import { SALES } from '../../utils/navigation.js';
import { DefaultQuoteCard } from './components/QuoteCard.js';
import { QuoteDetail } from './components/QuoteDetail.js';
import type { QuotePages } from './quote.types.js';
import { statusFilter, statusIn } from './utils/statusFilter.js';

const PATH = '/quotes';

/** The pages about quotes: what customers went to pay for, whether or not they did. */
export function quotePages<R extends AnyAdminRoutes>(
  appRoutes: R,
): QuotePages<R> {
  // Inside, only the shop's own fields matter
  const routes = appRoutes as unknown as ShopAdminRoutes;

  const QuoteCard = defineSlot('QuoteCard', DefaultQuoteCard);

  const quoteList = definePage({
    path: PATH,
    nav: { section: SALES, title: 'Quotes' },
    source: routes.listQuotes,
    rows: 'quotes',
    input: (location) => ({
      query: { ...listQueryOf(location), status: statusIn(location) },
    }),
    transform: ({ data, more }, location) => ({
      ...data,
      ...listQueryOf(location),
      status: statusIn(location),
      more,
    }),

    component: ({ quotes, status, ...list }) => (
      <ListPage
        title="Quotes"
        path={PATH}
        filter={statusFilter(status)}
        {...list}
      >
        {quotes.map((quote) => (
          <QuoteCard key={quote.id} quote={quote} />
        ))}
      </ListPage>
    ),
  });

  const quoteDetail = definePage({
    path: `${PATH}/:id`,
    source: routes.getQuote,
    input: ({ params }) => ({ params: { id: params.id! } }),
    transform: ({ data }) => ({ quote: data }),
    component: ({ quote }) => <QuoteDetail quote={quote} />,
  });

  return {
    pages: { quoteList, quoteDetail },
    slots: { QuoteCard: QuoteCard as Slot },
  };
}
