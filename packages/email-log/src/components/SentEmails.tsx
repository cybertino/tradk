import { ErrorMessage, ListResults, useSourcePages } from '@tradk/admin-react';

import type { EmailLogRoutes } from '../routes.js';
import { SentEmailRow } from './SentEmailRow.js';

export interface SentEmailsProps {
  /** The app's contract, with `emailLogRoutes` in it. */
  routes: EmailLogRoutes;
  /** Shows the emails about this, e.g. `order:42`. */
  reference?: string | null;
  /** Shows the emails to this address. */
  recipient?: string | null;
}

/**
 * The emails about something or to someone. Each links to its page, one of
 * `emailLogPages()`:
 *
 *   OrderSection: ({ order }) => <SentEmails routes={adminRoutes} reference={`order:${order.id}`} />,
 *
 * Without either, e.g. for a customer who has no address, it shows nothing.
 */
export function SentEmails({ routes, reference, recipient }: SentEmailsProps) {
  if (!reference && !recipient) {
    return null;
  }

  return (
    <EmailList
      routes={routes}
      query={{
        reference: reference ?? undefined,
        recipient: recipient ?? undefined,
      }}
    />
  );
}

interface EmailListProps {
  routes: EmailLogRoutes;
  query: { reference?: string; recipient?: string };
}

function EmailList({ routes, query }: EmailListProps) {
  const { data, error, more } = useSourcePages(
    routes.listSentEmails,
    { query },
    'emails',
  );

  return (
    <section className="mt-8 space-y-3" aria-label="Emails">
      <h2 className="text-base font-semibold">Emails</h2>

      {error && <ErrorMessage message={error.message} />}

      {data && (
        <ListResults
          hasMore={data.hasMore}
          more={more}
          emptyText="No emails were sent."
        >
          {data.emails.map((email) => (
            <SentEmailRow key={email.id} email={email} />
          ))}
        </ListResults>
      )}
    </section>
  );
}
