import {
  definePage,
  listQueryOf,
  ListPage,
  type ListQueryValue,
  type Page,
  type PageLocation,
} from '@tradk/admin-react';
import { MailIcon } from 'lucide-react';

import { SentEmailDetail } from './components/SentEmailDetail.js';
import { SentEmailRow } from './components/SentEmailRow.js';
import type { EmailLogRoutes } from './routes.js';
import { EMAIL_PATH, EMAILS_PATH, parentPath } from './utils/emailPath.js';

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
 * All emails, also those that couldn't be sent, and the page that shows one, which `<SentEmails>` links to
 * too. For the app's contract, next to its other pages:
 *
 *   <Admin pages={{ ...shop.pages, ...emailLogPages(adminRoutes) }} ... />
 */
export function emailLogPages(routes: EmailLogRoutes): {
  sentEmailList: Page;
  sentEmail: Page;
} {
  const sentEmailList = definePage({
    path: EMAILS_PATH,
    nav: { section: MESSAGES, title: 'Emails' },
    source: routes.listSentEmails,
    rows: 'emails',
    input: (location) => ({ query: queryOf(location) }),
    transform: ({ data, more }, location) => ({
      ...data,
      ...queryOf(location),
      more,
    }),

    component: ({ emails, status, ...list }) => (
      <ListPage
        title="Emails"
        path={EMAILS_PATH}
        filter={{
          name: 'status',
          label: 'Status',
          value: status,
          options: STATUSES,
        }}
        {...list}
      >
        {emails.map((email) => (
          <SentEmailRow key={email.id} email={email} routes={routes} />
        ))}
      </ListPage>
    ),
  });

  const sentEmail = definePage({
    path: EMAIL_PATH,
    parent: ({ query }) => parentPath(query.from),
    source: routes.getSentEmail,
    input: ({ params }) => ({ params: { id: params.id! } }),
    transform: ({ data }) => ({ email: data }),
    component: (props) => <SentEmailDetail {...props} routes={routes} />,
  });

  return { sentEmailList, sentEmail };
}
