import { shopError } from '../../../shared/utils/shopError.js';
import type { ProductOption } from '../internal/addProductOptions.js';

/**
 * The ids of the values with these codes, by the options' codes. Whether each
 * option has one is checked with the variant.
 */
export function chosenValueIds(
  options: ProductOption[],
  chosen: Record<string, string>,
): string[] {
  return Object.entries(chosen).map(([optionCode, valueCode]) => {
    const value = options
      .find(({ code }) => code === optionCode)
      ?.values.find(({ code }) => code === valueCode);

    if (!value) {
      throw shopError(
        'VARIANT_OPTIONS_INVALID',
        `The product has no option "${optionCode}" with the value "${valueCode}".`,
      );
    }

    return value.id;
  });
}
