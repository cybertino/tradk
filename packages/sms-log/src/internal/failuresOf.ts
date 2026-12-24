import { inArray, type DbContext } from '@tradk/db';

import { SmsFailures } from '../tables/index.js';

/** The attempts that failed, of each of the SMS, in order. */
export async function failuresOf(db: DbContext, smsIds: string[]) {
  const rows =
    smsIds.length === 0
      ? []
      : await db
          .query(SmsFailures)
          .where((t) => inArray(t.smsId, smsIds))
          .orderBy((t) => t.attempt);

  return (smsId: string) => rows.filter((row) => row.smsId === smsId);
}
