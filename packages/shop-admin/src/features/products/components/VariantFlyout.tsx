import {
  Button,
  MoneyInput,
  SidePanelActions,
  SidePanelFlyout,
  SidePanelGroup,
  Switch,
  TextInput,
} from '@tradk/admin-react';
import { Trash2Icon } from 'lucide-react';
import type { ReactNode } from 'react';

import { useFirstInputFocus } from '../../../hooks/useFirstInputFocus.js';
import {
  type DraftOption,
  type DraftVariant,
  skuOf,
  titleOf,
  type VariantFields,
} from '../utils/productDraft.js';
import { StockInput } from './StockInput.js';

interface VariantFlyoutProps {
  open: boolean;
  onClose(): void;
  /** When it has slid out. */
  onClosed(): void;
  options: DraftOption[];
  /** What's changed is changed for all of them. */
  selected: DraftVariant[];
  /** The product's slug, for the suggested SKU. */
  slug: string;
  /** Not for all variants there are, as a product needs one. */
  removable: boolean;
  onChange(changes: VariantFields): void;
  onRemove(): void;
  /** More rows, if it's a single variant. */
  moreFields?(id: string): ReactNode;
}

/** Over the side panel: the variants that are selected on the page, until it's closed. */
export function VariantFlyout({
  open,
  onClose,
  onClosed,
  options,
  selected,
  slug,
  removable,
  onChange,
  onRemove,
  moreFields,
}: VariantFlyoutProps) {
  const single = selected.length === 1 ? selected[0] : undefined;

  return (
    <SidePanelFlyout
      open={open}
      title={
        single
          ? titleOf(options, single.valueIds)
          : `${selected.length} variants`
      }
      onClose={onClose}
      onClosed={onClosed}
      footer={
        <Button intent="primary" onPress={onClose}>
          Done
        </Button>
      }
    >
      {/* Other variants, other inputs: a price that's half typed isn't theirs */}
      {selected.length > 0 && (
        <VariantFields
          key={selected.map(({ id }) => id).join()}
          selected={selected}
          sku={single && skuOf(single, options, slug)}
          removable={removable}
          onChange={onChange}
          onRemove={onRemove}
        >
          {single && moreFields?.(single.id)}
        </VariantFields>
      )}
    </SidePanelFlyout>
  );
}

interface VariantFieldsProps extends Pick<
  VariantFlyoutProps,
  'selected' | 'removable' | 'onChange' | 'onRemove'
> {
  /** Only for a single variant, as no two can have the same. */
  sku: string | undefined;
  children: ReactNode;
}

function VariantFields({
  selected,
  sku,
  removable,
  onChange,
  onRemove,
  children,
}: VariantFieldsProps) {
  const element = useFirstInputFocus();

  return (
    <div ref={element}>
      <SidePanelGroup title="Price and stock">
        <SharedFields selected={selected} onChange={onChange} />

        {sku !== undefined && (
          <TextInput
            label="SKU"
            value={sku}
            onChange={(value) => onChange({ sku: value })}
          />
        )}

        {children}

        {removable && (
          <SidePanelActions>
            <Button onPress={onRemove}>
              <Trash2Icon />
              Remove
            </Button>
          </SidePanelActions>
        )}
      </SidePanelGroup>
    </div>
  );
}

/** The fields that several variants can have the same value of. Empty if theirs differ. */
function SharedFields({
  selected,
  onChange,
}: Pick<VariantFlyoutProps, 'selected' | 'onChange'>) {
  const [{ price, stock, unavailable }] = selected as [DraftVariant];
  const samePrice = selected.every((variant) => variant.price === price);
  const sameStock = selected.every((variant) => variant.stock === stock);

  const sameAvailable = selected.every(
    (variant) => variant.unavailable === unavailable,
  );

  return (
    <>
      <MoneyInput
        label="Price"
        placeholder={samePrice ? undefined : 'They differ'}
        value={samePrice ? price : null}
        onChange={(value) => onChange({ price: value })}
      />
      <StockInput
        label="Stock"
        value={sameStock ? stock : null}
        differs={!sameStock}
        onChange={(value) => onChange({ stock: value })}
      />
      <Switch
        label={sameAvailable ? 'Available' : 'Available (they differ)'}
        checked={sameAvailable && !unavailable}
        onChange={(available) => onChange({ unavailable: !available })}
      />
    </>
  );
}
