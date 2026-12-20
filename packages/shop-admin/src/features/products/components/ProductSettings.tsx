import {
  MoneyInput,
  SidePanelGroup,
  Switch,
  TextInput,
} from '@tradk/admin-react';
import type { ReactNode } from 'react';

import {
  type DraftVariant,
  skuOf,
  type VariantFields,
} from '../utils/productDraft.js';
import { StockInput } from './StockInput.js';

interface ProductSettingsProps {
  active: boolean;
  onActiveChange(active: boolean): void;
  /** The only variant of a product without options. Others aren't shown here. */
  variant: DraftVariant | undefined;
  /** The product's slug, for the suggested SKU. */
  slug: string;
  errors: Record<string, string | undefined>;
  onVariantChange(changes: VariantFields): void;
  /** More rows about the variant. */
  children?: ReactNode;
}

/** In the side panel: what a product has besides its name and slug. */
export function ProductSettings({
  active,
  onActiveChange,
  variant,
  slug,
  errors,
  onVariantChange,
  children,
}: ProductSettingsProps) {
  return (
    <>
      <SidePanelGroup title="Visibility">
        <Switch label="Enabled" checked={active} onChange={onActiveChange} />

        {variant && (
          <Switch
            label="Available"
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
            label="Stock"
            value={variant.stock}
            error={errors.stock}
            onChange={(stock) => onVariantChange({ stock })}
          />
          {children}
        </SidePanelGroup>
      )}
    </>
  );
}
