import { SentEmails } from '@tradk/email-log/react';

import { adminRoutes } from '../../contract/admin';
import { orderReference } from '../../emails/references';

/** What the shop sent about the order. */
export function OrderEmails({ order }: { order: { id: string } }) {
  return (
    <SentEmails routes={adminRoutes} reference={orderReference(order.id)} />
  );
}
