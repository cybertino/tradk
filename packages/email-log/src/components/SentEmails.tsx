import {
  ErrorMessage,
  ListRows,
  SidePanelGroup,
  useSourcePages,
  useViewAlert,
} from '@tradk/admin-react';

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
 * The emails about something or to someone, in the side panel. Each links to its
 * page, one of `emailLogPages()`:
 *
 *   <SidePanelView title="Messages" icon={<MailIcon />}>
 *     <SentEmails routes={adminRoutes} reference={`order:${order.id}`} />
 *   </SidePanelView>
 *
 * The view gets a red dot if any that's listed couldn't be sent.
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

  const failed = data?.emails.some(({ status }) => status === 'failed');

  useViewAlert(failed ? "Some emails weren't sent" : undefined);

  return (
    <SidePanelGroup title="Emails">
      {error && <ErrorMessage message={error.message} />}

      {data && (
        <ListRows
          hasMore={data.hasMore}
          more={more}
          emptyText="No emails were sent."
        >
          {data.emails.map((email) => (
            <SentEmailRow
              key={email.id}
              email={email}
              routes={routes}
              compact
            />
          ))}
        </ListRows>
      )}
    </SidePanelGroup>
  );
}
