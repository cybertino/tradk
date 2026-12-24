import {
  definePage,
  listQueryOf,
  ListPage,
  type ListQueryValue,
  type Page,
  type PageLocation,
} from '@tradk/admin-react';
import { MailIcon } from 'lucide-react';

import { SentSmsRow } from './components/SentSmsRow.js';
import type { SmsLogRoutes } from './routes.js';

/** Where all SMS are in the admin. */
const SMS_PATH = '/sent-sms';

/** The menu's section, together with what other packages send. */
const MESSAGES = { title: 'Messages', icon: MailIcon };

type Status = 'sent' | 'unsent';

const STATUSES: Record<Status, string> = { unsent: 'Not sent', sent: 'Sent' };

/** The list's search and filter, from the page's URL, which may have anything. */
function queryOf(location: PageLocation): ListQueryValue & { status?: Status } {
  const { status = '' } = location.query;

  return {
    ...listQueryOf(location),
    status: Object.hasOwn(STATUSES, status) ? (status as Status) : undefined,
  };
}

/**
 * All SMS, also those that couldn't be sent. For the app's contract, next to
 * its other pages:
 *
 *   <Admin pages={{ ...shop.pages, ...smsLogPages(adminRoutes) }} ... />
 */
export function smsLogPages(routes: SmsLogRoutes): { sentSmsList: Page } {
  const sentSmsList = definePage({
    path: SMS_PATH,
    nav: { section: MESSAGES, title: 'SMS' },
    source: routes.listSentSms,
    rows: 'messages',
    input: (location) => ({ query: queryOf(location) }),
    transform: ({ data, more }, location) => ({
      ...data,
      ...queryOf(location),
      more,
    }),

    component: ({ messages, status, ...list }) => (
      <ListPage
        title="SMS"
        path={SMS_PATH}
        filter={{
          name: 'status',
          label: 'Status',
          value: status,
          options: STATUSES,
        }}
        {...list}
      >
        {messages.map((sms) => (
          <SentSmsRow key={sms.id} sms={sms} routes={routes} />
        ))}
      </ListPage>
    ),
  });

  return { sentSmsList };
}
