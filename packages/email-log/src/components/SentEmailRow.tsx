import { RowLink, useAdmin } from '@tradk/admin-react';
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemTitle,
} from '@tradk/admin-react/primitives';
import { EyeIcon } from 'lucide-react';

import type { EmailLogRoutes } from '../routes.js';
import type { ListedEmail } from '../types.js';
import { emailPath } from '../utils/emailPath.js';
import { sentOn, titleOf } from '../utils/emailTexts.js';
import { EmailStatus } from './EmailStatus.js';
import { RetryButton } from './RetryButton.js';

interface SentEmailRowProps {
  email: ListedEmail;
  routes: EmailLogRoutes;
  /** For the side panel, which is narrow. */
  compact?: boolean;
}

/** A click anywhere in the row opens the email, if there's something to show. */
export function SentEmailRow({ email, routes, compact }: SentEmailRowProps) {
  const { location } = useAdmin();
  const { id, recipient, status, missingReason } = email;
  const title = titleOf(email);
  const hasPreview = status === 'sent' && !missingReason;

  return (
    <Item className="relative">
      <ItemContent>
        <ItemTitle className="w-full items-start justify-between gap-3">
          {hasPreview ? (
            <RowLink to={emailPath(id, location.path)}>{title}</RowLink>
          ) : (
            <span className="wrap-anywhere">{title}</span>
          )}
          {hasPreview && <PreviewIcon />}
        </ItemTitle>
        {recipient && (
          <ItemDescription className="text-xs">{recipient}</ItemDescription>
        )}
        <ItemDescription className="text-xs">{sentOn(email)}</ItemDescription>
        <EmailStatus email={email} />
      </ItemContent>

      {status === 'failed' && !missingReason && (
        <ItemActions className={compact ? 'basis-full' : undefined}>
          <RetryButton id={id} routes={routes} />
        </ItemActions>
      )}
    </Item>
  );
}

/** Says that a click shows the email. */
function PreviewIcon() {
  return (
    <span className="shrink-0 text-muted-foreground">
      <EyeIcon className="size-4" />
      <span className="sr-only">Preview</span>
    </span>
  );
}
