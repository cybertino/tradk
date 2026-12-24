import { formatDateTime, PageTitle, SidePanelGroup } from '@tradk/admin-react';

import type { EmailLogRoutes } from '../routes.js';
import type { FullEmail } from '../types.js';
import { titleOf } from '../utils/emailTexts.js';
import { EmailFrame } from './EmailFrame.js';
import { EmailStatus } from './EmailStatus.js';
import { EmailAttachments } from './EmailAttachments.js';
import { MissingEmail } from './MissingEmail.js';
import { ResendButton } from './ResendButton.js';

interface SentEmailDetailProps {
  email: FullEmail;
  routes: EmailLogRoutes;
}

/** What an email said, with who got it in the side panel. */
export function SentEmailDetail({ email, routes }: SentEmailDetailProps) {
  const { recipient, content, status, missingReason, attachments } = email;
  const title = titleOf(email);

  return (
    <>
      <PageTitle>{title}</PageTitle>
      {content && <ResendButton email={email} routes={routes} />}

      {content && <EmailFrame html={content.html} />}
      {status === 'sent' && missingReason && (
        <MissingEmail reason={missingReason} />
      )}
      {status !== 'sent' && <EmailStatus email={email} />}

      <SidePanelGroup title="Subject">
        <p className="font-semibold wrap-anywhere">{title}</p>
      </SidePanelGroup>

      <SidePanelGroup title={status === 'sent' ? 'Sent' : 'Not sent'}>
        <p className="wrap-anywhere">{recipient}</p>
        <p className="text-muted-foreground">{formatDateTime(email.sentAt)}</p>
        {status === 'sent' && <EmailStatus email={email} />}
      </SidePanelGroup>

      {attachments && <EmailAttachments attachments={attachments} />}
    </>
  );
}
