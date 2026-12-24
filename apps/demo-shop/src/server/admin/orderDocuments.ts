import type { PdfFile } from '@tradk/pdf';

import { documents } from '../documents';
import { tradk } from '../tradk';

/** An order's documents, by their names in URLs. */
const ORDER_DOCUMENTS = {
  summary: (orderId) => documents.render('orderSummary', { orderId }),

  /** What was offered, before it was ordered. */
  quote: async (orderId) => {
    const { quoteId } = await tradk.actions.getOrder(orderId);

    return documents.render('quote', { quoteId });
  },
} satisfies Record<string, (orderId: string) => Promise<PdfFile>>;

export type OrderDocument = keyof typeof ORDER_DOCUMENTS;

/** Nothing if there are no documents of that name. Call it in a context. */
export async function renderOrderDocument(
  name: string,
  orderId: string,
): Promise<PdfFile | undefined> {
  return Object.hasOwn(ORDER_DOCUMENTS, name)
    ? ORDER_DOCUMENTS[name as OrderDocument](orderId)
    : undefined;
}
