import { DeliveryStatus } from '@tradk/admin-react';
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemTitle,
} from '@tradk/admin-react/primitives';

import type { SmsLogRoutes } from '../routes.js';
import type { ListedSms } from '../types.js';
import { attemptOf, MISSING_TEXTS, sentOn } from '../utils/smsTexts.js';
import { RetryButton } from './RetryButton.js';

interface SentSmsRowProps {
  sms: ListedSms;
  routes: SmsLogRoutes;
  /** For the side panel, which is narrow. */
  compact?: boolean;
}

export function SentSmsRow({ sms, routes, compact }: SentSmsRowProps) {
  const { id, recipient, parts, status, attempts, missingReason } = sms;

  return (
    <Item>
      <ItemContent>
        <ItemTitle>
          <Text sms={sms} />
        </ItemTitle>
        {recipient && (
          <ItemDescription className="text-xs">{recipient}</ItemDescription>
        )}
        <ItemDescription className="text-xs">
          {sentOn(sms)}
          {parts !== null && parts > 1 && `, ${parts} parts`}
        </ItemDescription>
        <DeliveryStatus
          status={status}
          attempts={attempts}
          failures={sms.failures.map(attemptOf)}
        />
      </ItemContent>

      {status === 'failed' && !missingReason && (
        <ItemActions className={compact ? 'basis-full' : undefined}>
          <RetryButton id={id} routes={routes} />
        </ItemActions>
      )}
    </Item>
  );
}

/** Its name in the code, if it failed before it had a text. */
function Text({ sms: { text, name, missingReason } }: { sms: ListedSms }) {
  if (missingReason) {
    return (
      <span className="text-muted-foreground">
        {MISSING_TEXTS[missingReason]}
      </span>
    );
  }

  return (
    <span className="whitespace-pre-line wrap-anywhere">{text ?? name}</span>
  );
}
