import { RowLink, useAdmin } from '@tradk/admin-react';
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemTitle,
} from '@tradk/admin-react/primitives';
import { EyeIcon } from 'lucide-react';

import type { ListedEmail } from '../types.js';
import { emailPath } from '../utils/emailPath.js';
import { MISSING_TEXTS, sentAt } from '../utils/emailTexts.js';

/** A click anywhere in the row opens the email, if there's something to show. */
export function SentEmailRow({ email }: { email: ListedEmail }) {
  const { location } = useAdmin();
  const { id, subject, recipient, missingReason } = email;

  return (
    <Item className="relative">
      <ItemContent>
        <ItemTitle>
          {missingReason ? (
            <span className="wrap-anywhere">{subject}</span>
          ) : (
            <RowLink to={emailPath(id, location.path)}>{subject}</RowLink>
          )}
        </ItemTitle>
        <ItemDescription>
          {recipient}, {sentAt(email)}
        </ItemDescription>
      </ItemContent>

      <ItemActions>
        {missingReason ? (
          <span
            className="text-muted-foreground"
            title={MISSING_TEXTS[missingReason].text}
          >
            No preview
          </span>
        ) : (
          <PreviewMark />
        )}
      </ItemActions>
    </Item>
  );
}

function PreviewMark() {
  return (
    <span className="flex items-center gap-1.5 font-medium text-primary dark:text-[color-mix(in_oklab,var(--primary),white_35%)]">
      <EyeIcon className="size-4" />
      Preview
    </span>
  );
}
