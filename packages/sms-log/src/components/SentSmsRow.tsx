import {
  Item,
  ItemContent,
  ItemDescription,
  ItemTitle,
} from '@tradk/admin-react/primitives';

import type { ListedSms } from '../types.js';

const MISSING_TEXTS = {
  expired: "The text isn't kept anymore",
  not_kept: "The text isn't kept, as it may have secrets",
} satisfies Record<NonNullable<ListedSms['missingReason']>, string>;

export function SentSmsRow({ sms }: { sms: ListedSms }) {
  const { text, missingReason, recipient, parts } = sms;

  return (
    <Item>
      <ItemContent>
        <ItemTitle>
          {missingReason ? (
            <span className="text-muted-foreground">
              {MISSING_TEXTS[missingReason]}
            </span>
          ) : (
            <span className="whitespace-pre-line wrap-anywhere">{text}</span>
          )}
        </ItemTitle>
        <ItemDescription>
          {recipient}, {sentAt(sms)}
          {parts > 1 && `, ${parts} parts`}
        </ItemDescription>
      </ItemContent>
    </Item>
  );
}

function sentAt({ sentAt }: ListedSms): string {
  return sentAt.toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}
