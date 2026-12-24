import {
  and,
  columnsOf,
  databaseTime,
  eq,
  ne,
  sql,
  type DbContext,
} from '@tradk/db';
import type { FailedEmail, KeepContent } from '@tradk/email';
import { defineAction } from '@tradk/framework';

import {
  EmailContents,
  EmailFailures,
  SentEmails,
  type EmailStatus,
} from '../tables/index.js';
import { errorCode, errorTexts } from '../utils/errorDetails.js';
import { expiresAt } from '../utils/expiresAt.js';

export interface SaveFailureInput {
  email: FailedEmail;
  keepContent: KeepContent;
}

/** Does nothing if the email is sent: another worker did it meanwhile. */
export const saveFailure = defineAction(
  async ({ db }, { email, keepContent }: SaveFailureInput) => {
    const attempt =
      (await updateEntry(db, email)) ??
      (await addEntry(db, email, keepContent));

    if (attempt === undefined) {
      return;
    }

    const { id, transport, stage, error } = email;

    await db.insert(EmailFailures).values({
      emailId: id,
      attempt,
      transport,
      stage,
      code: errorCode(error),
      ...(keepContent !== false && errorTexts(error)),
    });
  },
);

/** Returns which attempt it was, if there were others. */
async function updateEntry(
  db: DbContext,
  email: FailedEmail,
): Promise<number | undefined> {
  const { id, to, subject } = email;

  const [entry] = await db
    .update(SentEmails)
    .set({
      status: statusOf(email),
      attempts: sql`${columnsOf(SentEmails).attempts} + 1`,
      sentAt: databaseTime(),
      // Not known this time, maybe, but before
      ...(to !== undefined && { recipient: to }),
      ...(subject !== undefined && { subject }),
    })
    .where((t) => and(eq(t.id, id), ne(t.status, 'sent')))
    .returning((t) => ({ attempts: t.attempts }));

  return entry?.attempts;
}

async function addEntry(
  db: DbContext,
  email: FailedEmail,
  keepContent: KeepContent,
): Promise<number | undefined> {
  if (email.skipped) {
    return undefined;
  }

  const { id, name, job, to, subject, reference } = email;
  const keep = keepContent !== false;

  const [added] = await db
    .insert(SentEmails)
    .values({
      id,
      name,
      status: statusOf(email),
      recipient: to,
      subject,
      reference,
      storage: keep ? 'database' : null,
      missingReason: keep ? null : 'not_kept',
    })
    .onConflictDoNothing()
    .returning((t) => ({ attempts: t.attempts }));

  if (added && keep) {
    await db.insert(EmailContents).values({
      emailId: id,
      job: job.name,
      payload: job.payload,
      expiresAt: expiresAt(keepContent),
    });
  }

  return added?.attempts;
}

function statusOf({ willRetry }: FailedEmail): EmailStatus {
  return willRetry ? 'retrying' : 'failed';
}
