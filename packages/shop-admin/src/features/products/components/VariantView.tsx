import {
  Button,
  MoneyInput,
  SidePanelGroup,
  SidePanelView,
  TextInput,
} from '@tradk/admin-react';
import { TagIcon } from 'lucide-react';

import {
  type DraftOption,
  type DraftVariant,
  skuOf,
  titleOf,
} from '../utils/productDraft.js';

/** The view's title, to open it. */
export const VARIANT_VIEW = 'Variant';

type Changes = Partial<Pick<DraftVariant, 'sku' | 'price' | 'stock'>>;

interface VariantViewProps {
  options: DraftOption[];
  /** At least one. What's changed is changed for all of them. */
  selected: DraftVariant[];
  slug: string;
  /** Not for all variants there are, as a product needs one. */
  removable: boolean;
  onChange(changes: Changes): void;
  onRemove(): void;
}

/** In the side panel: the variants that are selected in the matrix. */
export function VariantView({
  options,
  selected,
  slug,
  removable,
  onChange,
  onRemove,
}: VariantViewProps) {
  const [first] = selected;
  const single = selected.length === 1;
  const title = single
    ? titleOf(options, first!.valueIds)
    : `${selected.length} variants`;

  return (
    <SidePanelView title={VARIANT_VIEW} icon={<TagIcon />}>
      <SidePanelGroup title={title}>
        {/* Other variants, other inputs: a price that's half typed isn't theirs */}
        <div key={selected.map(({ id }) => id).join()} className="grid gap-4">
          {single && (
            <TextInput
              label="SKU"
              value={skuOf(first!, options, slug)}
              onChange={(sku) => onChange({ sku })}
            />
          )}

          <SharedFields selected={selected} onChange={onChange} />

          {removable && <Button onPress={onRemove}>Remove</Button>}
        </div>
      </SidePanelGroup>
    </SidePanelView>
  );
}

/** The fields that several variants can have the same value of. Empty if theirs differ. */
function SharedFields({
  selected,
  onChange,
}: Pick<VariantViewProps, 'selected' | 'onChange'>) {
  const [{ price, stock }] = selected as [DraftVariant];
  const samePrice = selected.every((variant) => variant.price === price);
  const sameStock = selected.every((variant) => variant.stock === stock);

  return (
    <>
      <MoneyInput
        label={samePrice ? 'Price' : 'Price (they differ)'}
        value={samePrice ? price : null}
        onChange={(value) => onChange({ price: value })}
      />
      <TextInput
        label={sameStock ? 'Stock (empty: not tracked)' : 'Stock (they differ)'}
        type="number"
        value={sameStock ? String(stock ?? '') : ''}
        onChange={(value) =>
          onChange({ stock: value === '' ? null : Number(value) })
        }
      />
    </>
  );
}
