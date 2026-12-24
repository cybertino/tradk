import { SidePanelGroup } from '@tradk/admin-react';

import type { FullEmail } from '../types.js';

interface EmailAttachmentsProps {
  attachments: NonNullable<FullEmail['attachments']>;
}

/** Which files went with the email. They aren't kept, so they can't be opened. */
export function EmailAttachments({ attachments }: EmailAttachmentsProps) {
  return (
    <SidePanelGroup title="Attachments">
      <ul className="grid gap-1">
        {attachments.map(({ filename, size }, index) => (
          <li key={index} className="wrap-anywhere">
            {filename}{' '}
            <span className="text-muted-foreground">{formatSize(size)}</span>
          </li>
        ))}
      </ul>
    </SidePanelGroup>
  );
}

function formatSize(bytes: number): string {
  const kilobytes = bytes / 1024;

  return kilobytes < 1024
    ? `${Math.max(1, Math.round(kilobytes))} KB`
    : `${(kilobytes / 1024).toFixed(1)} MB`;
}
