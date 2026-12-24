import { and, eq, isNull, ne } from '@tradk/db';
import { defineAction } from '@tradk/framework';
import type { SmsJob } from '@tradk/sms';

import { SentMessages } from '../tables/index.js';

export const loadJob = defineAction(
  ({ db }, id: string): Promise<SmsJob | undefined> =>
    db
      .query(SentMessages)
      .where((t) =>
        and(eq(t.id, id), ne(t.status, 'sent'), isNull(t.missingReason)),
      )
      .select((t) => ({ name: t.name, payload: t.payload }))
      .first(),
);
