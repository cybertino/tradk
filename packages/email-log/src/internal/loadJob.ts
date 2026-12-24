import { eq } from '@tradk/db';
import type { EmailJob } from '@tradk/email';
import { defineAction } from '@tradk/framework';

import { EmailContents } from '../tables/index.js';

export const loadJob = defineAction(
  async ({ db }, id: string): Promise<EmailJob | undefined> => {
    const row = await db
      .query(EmailContents)
      .where((t) => eq(t.emailId, id))
      .select((t) => ({ name: t.job, payload: t.payload }))
      .first();

    return row?.name ? { name: row.name, payload: row.payload } : undefined;
  },
);
