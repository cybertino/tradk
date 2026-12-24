import { Text } from '@react-pdf/renderer';

import { SaleDocument } from './components/SaleDocument.tsx';
import type { Sale } from './document.types.ts';
import { formatDate } from './formatDate.ts';
import { quoteNumber } from './quoteNumber.ts';

export interface QuoteProps {
  quote: Sale & { id: string; expiresAt: Date | null };
}

export default function Quote({ quote }: QuoteProps) {
  const facts: [string, string][] = [['Date', formatDate(quote.createdAt)]];

  if (quote.expiresAt) {
    facts.push(['Valid until', formatDate(quote.expiresAt)]);
  }

  return (
    <SaleDocument
      title={`Quote ${quoteNumber(quote.id)}`}
      facts={facts}
      sale={quote}
    >
      <Text style={{ marginTop: 24 }}>This is a quote, not an invoice.</Text>
    </SaleDocument>
  );
}
