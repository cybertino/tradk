import {
  Button,
  Checkbox,
  MoneyInput,
  Select,
  TextInput,
  type useForm,
} from '@tradk/admin-react';
import type { FormEvent, ReactNode } from 'react';

import { FormActions } from '../../../components/FormActions.js';
import type {
  BaseProduct,
  BaseVariant,
  BaseVariantChanges,
} from '../product.types.js';

interface VariantFormProps {
  product: BaseProduct;
  /** Missing for a new one. */
  variant?: BaseVariant;
  form: ReturnType<typeof useForm<BaseVariantChanges>>;
  submit: string;
  running: boolean;
  onSubmit(): void;
  onCancel(): void;
  /** More fields. */
  children?: ReactNode;
}

/** The fields of a variant, new or not. */
export function VariantForm({
  product,
  variant,
  form,
  submit,
  running,
  onSubmit,
  onCancel,
  children,
}: VariantFormProps) {
  const { changes, change, changed, errors } = form;
  const values = { ...variant, ...changes };
  const optionValueIds =
    changes.optionValueIds ?? variant?.optionValues.map(({ id }) => id) ?? [];
  const complete =
    Boolean(values.sku) &&
    typeof values.price === 'number' &&
    optionValueIds.length === product.options.length;

  function handleSubmit(event: FormEvent): void {
    event.preventDefault();
    onSubmit();
  }

  return (
    <form
      className="grid gap-4 rounded-lg border bg-card p-4"
      onSubmit={handleSubmit}
    >
      <OptionSelects
        product={product}
        value={optionValueIds}
        onChange={(ids) => change({ optionValueIds: ids })}
      />

      <div className="grid grid-cols-2 gap-4">
        <TextInput
          label="SKU"
          value={values.sku ?? ''}
          error={errors.fields.sku}
          onChange={(sku) => change({ sku })}
        />
        <TextInput
          label="Name"
          value={values.name ?? ''}
          error={errors.fields.name}
          onChange={(name) => change({ name: name || null })}
        />

        {/* The contract has no price that's empty, so an empty one is left out, and the form isn't complete */}
        <MoneyInput
          label="Price"
          value={values.price ?? null}
          error={errors.fields.price}
          onChange={(price) => change({ price: price ?? undefined })}
        />

        <MoneyInput
          label="Price before discount"
          value={values.compareAtPrice ?? null}
          error={errors.fields.compareAtPrice}
          onChange={(compareAtPrice) => change({ compareAtPrice })}
        />

        <TextInput
          label="Stock (empty: not tracked)"
          type="number"
          value={String(values.stock ?? '')}
          error={errors.fields.stock}
          onChange={(stock) =>
            change({ stock: stock === '' ? null : Number(stock) })
          }
        />
      </div>

      <Checkbox
        label="Shown in the shop"
        checked={values.active ?? true}
        onChange={(active) => change({ active })}
      />
      <Checkbox
        label="Can't be bought"
        checked={values.unavailable ?? false}
        onChange={(unavailable) => change({ unavailable })}
      />
      {children}

      <FormActions
        submit={submit}
        disabled={running || !changed || !complete}
        error={errors.form}
      >
        <Button onPress={onCancel}>Cancel</Button>
      </FormActions>
    </form>
  );
}

interface OptionSelectsProps {
  product: BaseProduct;
  /** The ids of the chosen values. */
  value: string[];
  onChange(value: string[]): void;
}

/** One value for each of the product's options. */
function OptionSelects({ product, value, onChange }: OptionSelectsProps) {
  return product.options.map(({ option }) => {
    const ofOption = (id: string) =>
      option.values.some((item) => item.id === id);

    return (
      <Select
        key={option.id}
        label={option.name}
        value={value.find(ofOption) ?? ''}
        options={option.values.map(({ id, name }) => ({
          value: id,
          label: name,
        }))}
        onChange={(id) =>
          onChange([...value.filter((other) => !ofOption(other)), id])
        }
      />
    );
  });
}
