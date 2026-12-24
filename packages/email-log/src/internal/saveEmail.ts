import {
  and,
  columnsOf,
  databaseTime,
  eq,
  ne,
  sql,
  type DbContext,
} from '@tradk/db';
import type {
  EmailMessage,
  KeepContent,
  LoggedAttachment,
  SentEmail,
} from '@tradk/email';
import { defineAction, type ActionContext } from '@tradk/framework';

import { EmailContents, SentEmails } from '../tables/index.js';
import { expiresAt } from '../utils/expiresAt.js';

export interface SaveEmailInput {
  email: SentEmail;
  keepContent: KeepContent;
}

/** Does nothing if the log has it as sent: two workers may have sent it. */
export const saveEmail = defineAction(
  async (context, { email, keepContent }: SaveEmailInput) => {
    if (!(await saveEntry(context.db, email, keepContent !== false))) {
      return;
    }

    // What it needed to be tried again
    await context.db
      .delete(EmailContents)
      .where((t) => eq(t.emailId, email.id));

    if (keepContent !== false) {
      await saveContent(context, email, keepContent);
    }
  },
);

/** A new entry, or that of the attempts that failed. */
async function saveEntry(
  db: DbContext,
  { id, name, message, providerId, reference }: SentEmail,
  keep: boolean,
): Promise<boolean> {
  const entry = {
    name,
    recipient: message.to,
    subject: message.subject,
    reference,
    providerId,
    attachments: loggedAttachments(message),
    storage: keep ? 'database' : null,
    missingReason: keep ? null : ('not_kept' as const),
  };

  const [added] = await db
    .insert(SentEmails)
    .values({ id, ...entry })
    .onConflictDoNothing()
    .returning((t) => ({ id: t.id }));

  if (added) {
    return true;
  }

  const [updated] = await db
    .update(SentEmails)
    .set({
      ...entry,
      status: 'sent',
      attempts: sql`${columnsOf(SentEmails).attempts} + 1`,
      sentAt: databaseTime(),
    })
    .where((t) => and(eq(t.id, id), ne(t.status, 'sent')))
    .returning((t) => ({ id: t.id }));

  return updated !== undefined;
}

function loggedAttachments({
  attachments,
}: EmailMessage): LoggedAttachment[] | null {
  return (
    attachments?.map(({ filename, content }) => ({
      filename,
      size: content.length,
    })) ?? null
  );
}

async function saveContent(
  { db }: ActionContext,
  { id, payload, message }: SentEmail,
  keepContent: Exclude<KeepContent, false>,
): Promise<void> {
  await db.insert(EmailContents).values({
    emailId: id,
    payload,
    html: message.html,
    text: message.text,
    expiresAt: expiresAt(keepContent),
  });
}
