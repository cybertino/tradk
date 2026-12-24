import { inArray, type DbContext } from '@tradk/db';

import { EmailFailures } from '../tables/index.js';

/** The attempts that failed, of each of the emails, in order. */
export async function failuresOf(db: DbContext, emailIds: string[]) {
  const rows =
    emailIds.length === 0
      ? []
      : await db
          .query(EmailFailures)
          .where((t) => inArray(t.emailId, emailIds))
          .orderBy((t) => t.attempt);

  return (emailId: string) => rows.filter((row) => row.emailId === emailId);
}
