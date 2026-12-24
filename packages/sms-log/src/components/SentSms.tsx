import {
  ErrorMessage,
  ListRows,
  SidePanelGroup,
  useSourcePages,
  useViewAlert,
} from '@tradk/admin-react';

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
 * The SMS about something or to someone, with what they said, in the side panel:
 *
 *   <SidePanelView title="Messages" icon={<MailIcon />}>
 *     <SentSms routes={adminRoutes} reference={`order:${order.id}`} />
 *   </SidePanelView>
 *
 * The view gets a red dot if any that's listed couldn't be sent.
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

  const failed = data?.messages.some(({ status }) => status === 'failed');

  useViewAlert(failed ? "Some SMS weren't sent" : undefined);

  return (
    <SidePanelGroup title="SMS">
      {error && <ErrorMessage message={error.message} />}

      {data && (
        <ListRows
          hasMore={data.hasMore}
          more={more}
          emptyText="No SMS were sent."
        >
          {data.messages.map((sms) => (
            <SentSmsRow key={sms.id} sms={sms} routes={routes} compact />
          ))}
        </ListRows>
      )}
    </SidePanelGroup>
  );
}
