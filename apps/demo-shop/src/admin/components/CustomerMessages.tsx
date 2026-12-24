import { SentEmails } from '@tradk/email-log/react';
import { SentSms } from '@tradk/sms-log/react';

import { adminRoutes } from '../../contract/admin';
import { MessagesView } from './MessagesView';

interface CustomerMessagesProps {
  customer: { email: string | null; phone: string | null };
}

/** What the shop sent to the customer's address and phone, also about orders as a guest. */
export function CustomerMessages({ customer }: CustomerMessagesProps) {
  if (!customer.email && !customer.phone) {
    return null;
  }

  return (
    <MessagesView>
      <SentEmails routes={adminRoutes} recipient={customer.email} />
      <SentSms routes={adminRoutes} recipient={customer.phone} />
    </MessagesView>
  );
}
