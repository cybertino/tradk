import { MailXIcon } from 'lucide-react';

import type { MissingReason } from '../types.js';
import { MISSING_TEXTS } from '../utils/emailTexts.js';

/** In place of an email that can't be shown. */
export function MissingEmail({ reason }: { reason: MissingReason }) {
  const { title, text } = MISSING_TEXTS[reason];

  return (
    <div className="flex min-h-96 flex-col items-center justify-center gap-2 rounded-lg border border-dashed p-6 text-center">
      <MailXIcon className="mb-2 size-10 text-muted-foreground" />
      <h2 className="text-base font-semibold">{title}</h2>
      <p className="max-w-md text-muted-foreground">{text}</p>
    </div>
  );
}
