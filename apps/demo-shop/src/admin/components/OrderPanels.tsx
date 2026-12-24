import { OrderDocuments } from './OrderDocuments';
import { OrderMessages } from './OrderMessages';

/** What the shop adds to the side panel of an order. */
export function OrderPanels({ order }: { order: { id: string } }) {
  return (
    <>
      <OrderDocuments order={order} />
      <OrderMessages order={order} />
    </>
  );
}
