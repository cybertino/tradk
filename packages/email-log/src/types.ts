import type { ResponseOf } from '@tradk/api';

import type { EmailLogRoutes } from './routes.js';

/** An email as the list has it, without what it said. */
export type ListedEmail = ResponseOf<
  EmailLogRoutes['listSentEmails']
>['emails'][number];

/** Why an email can't be shown. */
export type MissingReason = NonNullable<ListedEmail['missingReason']>;

/** With what it said, if that's still kept. */
export type FullEmail = ResponseOf<EmailLogRoutes['getSentEmail']>;

/** An attempt that didn't send an email. */
export type Failure = ListedEmail['failures'][number];
