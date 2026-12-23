import {
  definePage,
  listQueryOf,
  ListPage,
  type Page,
} from '@tradk/admin-react';
import { MailIcon } from 'lucide-react';

import { SentEmailDetail } from './components/SentEmailDetail.js';
import { SentEmailRow } from './components/SentEmailRow.js';
import type { EmailLogRoutes } from './routes.js';
import { EMAIL_PATH, EMAILS_PATH, parentPath } from './utils/emailPath.js';

/** The menu's section: the list is all there is in it. */
const EMAILS = { title: 'Emails', icon: MailIcon };

/**
 * All sent emails, and the page that shows one, which `<SentEmails>` links to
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
    nav: { section: EMAILS, title: EMAILS.title },
    source: routes.listSentEmails,
    rows: 'emails',
    input: (location) => ({ query: listQueryOf(location) }),
    transform: ({ data, more }, location) => ({
      ...data,
      ...listQueryOf(location),
      more,
    }),

    component: ({ emails, ...list }) => (
      <ListPage title={EMAILS.title} path={EMAILS_PATH} {...list}>
        {emails.map((email) => (
          <SentEmailRow key={email.id} email={email} />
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
