import { ErrorMessage, ListResults, useSourcePages } from '@tradk/admin-react';

import type { SmsLogRoutes } from '../routes.js';
import { SentSmsRow } from './SentSmsRow.js';

export interface SentSmsProps {
  /** The app's contract, with `smsLogRoutes` in it. */
  routes: SmsLogRoutes;
  /** Shows the SMS about this, e.g. `order:42`. */
  reference?: string | null;
  /** Shows the SMS to this phone. */
  recipient?: string | null;
}

/**
 * The SMS about something or to someone, with what they said:
 *
 *   OrderSection: ({ order }) => <SentSms routes={adminRoutes} reference={`order:${order.id}`} />,
 *
 * Without either, e.g. for a customer who has no phone, it shows nothing.
 */
export function SentSms({ routes, reference, recipient }: SentSmsProps) {
  if (!reference && !recipient) {
    return null;
  }

  return (
    <SmsList
      routes={routes}
      query={{
        reference: reference ?? undefined,
        recipient: recipient ?? undefined,
      }}
    />
  );
}

interface SmsListProps {
  routes: SmsLogRoutes;
  query: { reference?: string; recipient?: string };
}

function SmsList({ routes, query }: SmsListProps) {
  const { data, error, more } = useSourcePages(
    routes.listSentSms,
    { query },
    'messages',
  );

  return (
    <section className="mt-8 space-y-3" aria-label="SMS">
      <h2 className="text-base font-semibold">SMS</h2>

      {error && <ErrorMessage message={error.message} />}

      {data && (
        <ListResults
          hasMore={data.hasMore}
          more={more}
          emptyText="No SMS were sent."
        >
          {data.messages.map((sms) => (
            <SentSmsRow key={sms.id} sms={sms} />
          ))}
        </ListResults>
      )}
    </section>
  );
}
