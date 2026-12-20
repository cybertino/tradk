import { Switch } from '@tradk/admin-react';
import type { ComponentType } from 'react';

import type {
  BaseVariant,
  BaseVariantChanges,
  VariantFormSectionProps,
} from '../product.types.js';

export interface VariantExtrasProps {
  variant: BaseVariant;
  changes: BaseVariantChanges;
  onChange(changes: BaseVariantChanges): void;
  FormSection: ComponentType<
    VariantFormSectionProps<BaseVariant, BaseVariantChanges>
  >;
}

/** More rows for a variant that exists: its plugins' fields, and a switch that shows it again if it's hidden. */
export function VariantExtras({
  variant,
  changes,
  onChange,
  FormSection,
}: VariantExtrasProps) {
  return (
    <>
      {!variant.active && (
        <Switch
          label="Shown in the shop"
          checked={changes.active ?? false}
          onChange={(active) => onChange({ active })}
        />
      )}

      <FormSection variant={variant} changes={changes} onChange={onChange} />
    </>
  );
}
