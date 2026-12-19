import {
  Checkbox,
  MoneyInput,
  SidePanelGroup,
  TextInput,
} from '@tradk/admin-react';

import { type DraftVariant, skuOf } from '../utils/productDraft.js';
import { StockInput } from './StockInput.js';

type Changes = Partial<Omit<DraftVariant, 'id' | 'valueIds'>>;

interface NewProductDetailsProps {
  active: boolean;
  onActiveChange(active: boolean): void;
  /** The only variant of a product without options. Others aren't shown here. */
  variant: DraftVariant | undefined;
  /** The product's address, for the suggested SKU. */
  slug: string;
  errors: Record<string, string | undefined>;
  onVariantChange(changes: Changes): void;
}

/** In the side panel: what a new product has besides its name and address. */
export function NewProductDetails({
  active,
  onActiveChange,
  variant,
  slug,
  errors,
  onVariantChange,
}: NewProductDetailsProps) {
  return (
    <>
      <SidePanelGroup title="Visibility">
        <Checkbox
          label="Shown in the shop"
          checked={active}
          onChange={onActiveChange}
        />

        {variant && (
          <Checkbox
            label="Available to buy"
            checked={!variant.unavailable}
            onChange={(available) =>
              onVariantChange({ unavailable: !available })
            }
          />
        )}
      </SidePanelGroup>

      {variant && (
        <SidePanelGroup title="Price and stock">
          <MoneyInput
            label="Price"
            value={variant.price}
            error={errors.price}
            onChange={(price) => onVariantChange({ price })}
          />
          <TextInput
            label="SKU"
            value={skuOf(variant, [], slug)}
            error={errors.sku}
            onChange={(sku) => onVariantChange({ sku })}
          />
          <StockInput
            label="Stock (empty: not tracked)"
            value={variant.stock}
            error={errors.stock}
            onChange={(stock) => onVariantChange({ stock })}
          />
        </SidePanelGroup>
      )}
    </>
  );
}
