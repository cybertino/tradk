import { formatMoney } from '@tradk/admin-react';
import { cn } from '@tradk/admin-react/primitives';

import type { DraftVariant } from '../utils/productDraft.js';

/** A variant's price, and whether it can be bought under it. */
export function VariantSummary({ variant }: { variant: DraftVariant }) {
  const { price } = variant;
  const { text, dot } = stateOf(variant);

  return (
    <>
      {price === null ? (
        <span className="text-destructive">No price</span>
      ) : (
        <span className="font-medium tabular-nums">{formatMoney(price)}</span>
      )}

      <span className="flex items-center gap-1.5 text-xs whitespace-nowrap text-muted-foreground">
        <span className={cn('size-1.5 shrink-0 rounded-full', dot)} />
        {text}
      </span>
    </>
  );
}

interface VariantState {
  text: string;
  /** Its color. */
  dot: string;
}

function stateOf({
  stock,
  reserved = 0,
  unavailable,
  active = true,
}: DraftVariant): VariantState {
  if (!active) {
    return { text: 'hidden', dot: 'bg-muted-foreground/60' };
  }

  if (unavailable) {
    return { text: 'unavailable', dot: 'bg-destructive' };
  }

  if (stock === null) {
    return { text: 'not tracked', dot: 'bg-muted-foreground/60' };
  }

  if (stock <= reserved) {
    return { text: 'sold out', dot: 'bg-destructive' };
  }

  return { text: `${stock} in stock`, dot: 'bg-success' };
}
