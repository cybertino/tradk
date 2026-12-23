import { PageTitle, SidePanelGroup } from '@tradk/admin-react';

import type { EmailLogRoutes } from '../routes.js';
import type { FullEmail } from '../types.js';
import { sentAt } from '../utils/emailTexts.js';
import { EmailFrame } from './EmailFrame.js';
import { MissingEmail } from './MissingEmail.js';
import { ResendButton } from './ResendButton.js';

interface SentEmailDetailProps {
  email: FullEmail;
  routes: EmailLogRoutes;
}

/** What an email said, with who got it in the side panel. */
export function SentEmailDetail({ email, routes }: SentEmailDetailProps) {
  const { subject, recipient, content, missingReason } = email;

  return (
    <>
      <PageTitle>{subject}</PageTitle>
      {content && <ResendButton email={email} routes={routes} />}

      {content && <EmailFrame html={content.html} />}
      {missingReason && <MissingEmail reason={missingReason} />}

      <SidePanelGroup title="Subject">
        <p className="font-semibold wrap-anywhere">{subject}</p>
      </SidePanelGroup>

      <SidePanelGroup title="Sent">
        <p className="wrap-anywhere">{recipient}</p>
        <p className="text-muted-foreground">{sentAt(email)}</p>
      </SidePanelGroup>
    </>
  );
}
