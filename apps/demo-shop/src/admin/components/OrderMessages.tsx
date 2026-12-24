import { SentEmails } from '@tradk/email-log/react';
import { SentSms } from '@tradk/sms-log/react';

import { adminRoutes } from '../../contract/admin';
import { orderReference } from '../../emails/references';
import { MessagesView } from './MessagesView';

/** What the shop sent about the order. */
export function OrderMessages({ order }: { order: { id: string } }) {
  const reference = orderReference(order.id);

  return (
    <MessagesView>
      <SentEmails routes={adminRoutes} reference={reference} />
      <SentSms routes={adminRoutes} reference={reference} />
    </MessagesView>
  );
}
