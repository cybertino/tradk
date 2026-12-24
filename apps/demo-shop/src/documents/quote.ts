import { defineDocument } from '@tradk/pdf';
import shop from '@tradk/shop';

import type { QuoteProps } from './Quote.tsx';
import { quoteNumber } from './quoteNumber.ts';
import { quoteSamples } from './samples.ts';

export const quote = defineDocument({
  load: async (
    _context,
    { quoteId }: { quoteId: string },
  ): Promise<QuoteProps> => ({ quote: await shop.actions.getQuote(quoteId) }),
  filename: ({ quote: { id } }) => `quote-${quoteNumber(id)}.pdf`,
  template: () => import('./Quote.tsx'),
  samples: quoteSamples,
});
