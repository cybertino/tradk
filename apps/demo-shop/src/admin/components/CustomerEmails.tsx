import { SentEmails } from '@tradk/email-log/react';

import { adminRoutes } from '../../contract/admin';

/** What the shop sent to the customer's address, also about orders as a guest. */
export function CustomerEmails({
  customer,
}: {
  customer: { email: string | null };
}) {
  return <SentEmails routes={adminRoutes} recipient={customer.email} />;
}
