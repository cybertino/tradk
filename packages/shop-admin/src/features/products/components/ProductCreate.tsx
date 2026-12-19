import {
  Checkbox,
  MoneyInput,
  Select,
  TextInput,
  useAction,
  useAdmin,
  useForm,
} from '@tradk/admin-react';
import { type FormEvent, useState } from 'react';

import { FormActions } from '../../../components/FormActions.js';
import { PageTitle } from '../../../components/PageTitle.js';
import type { ShopAdminRoutes } from '../../../routes.js';
import type { BaseOption } from '../product.types.js';
import { slugOf } from '../utils/slugOf.js';

interface NewProductFields {
  name: string;
  slug: string;
  sku: string;
  price: number | null;
}

interface ProductCreateProps {
  options: BaseOption[];
  route: ShopAdminRoutes['createProduct'];
}

/** Asks for what a product can't be without: its name, options and first variant. */
export function ProductCreate({ options, route }: ProductCreateProps) {
  const { navigate } = useAdmin();
  const { run, running } = useAction(route, {
    onSuccess: ({ id }) => navigate(`/products/${id}`),
  });
  const { changes, change, errors, fail } = useForm<NewProductFields>();
  const [optionValues, setOptionValues] = useState<OptionValues>({});

  const { name = '', sku = '', price = null } = changes;
  const slug = changes.slug ?? slugOf(name);
  const complete =
    name !== '' &&
    slug !== '' &&
    sku !== '' &&
    price !== null &&
    !Object.values(optionValues).includes('');

  async function create(event: FormEvent): Promise<void> {
    event.preventDefault();

    const variant = {
      sku,
      price: price!,
      options: optionValues,
    };
    const chosen = options.filter(({ code }) => code in optionValues);

    const [, error] = await run({
      body: {
        name,
        slug,
        options: chosen.map(({ id }) => ({ optionId: id })),
        variants: [variant],
      },
    });

    if (error) {
      fail(error, {
        slug: 'Another product has this address.',
        sku: 'Another variant has this SKU.',
      });
    }
  }

  return (
    <>
      <PageTitle>New product</PageTitle>

      <form className="grid max-w-md gap-4" onSubmit={create}>
        <TextInput
          label="Name"
          value={name}
          error={errors.fields.name}
          onChange={(value) => change({ name: value })}
        />
        <TextInput
          label="Address"
          value={slug}
          error={errors.fields.slug}
          onChange={(value) => change({ slug: value })}
        />
        <OptionFields
          options={options}
          value={optionValues}
          onChange={setOptionValues}
        />
        <TextInput
          label="SKU"
          value={sku}
          error={errors.fields.sku}
          onChange={(value) => change({ sku: value })}
        />
        <MoneyInput
          label="Price"
          value={price}
          error={errors.fields.price}
          onChange={(value) => change({ price: value })}
        />
        <FormActions
          submit="Create"
          disabled={running || !complete}
          error={errors.form}
        />
      </form>
    </>
  );
}

/** The first variant's value for each option, by their codes; empty until it's chosen. */
type OptionValues = Record<string, string>;

interface OptionFieldsProps {
  options: BaseOption[];
  value: OptionValues;
  onChange(value: OptionValues): void;
}

function OptionFields({ options, value, onChange }: OptionFieldsProps) {
  if (options.length === 0) {
    return null;
  }

  function toggle(code: string, chosen: boolean): void {
    const { [code]: _, ...others } = value;

    onChange(chosen ? { ...others, [code]: '' } : others);
  }

  return (
    <fieldset className="grid gap-4 rounded-lg border bg-card p-4">
      <legend className="px-1 text-sm font-medium">Variants differ by</legend>

      {options.map((option) => (
        <Checkbox
          key={option.id}
          label={option.name}
          checked={option.code in value}
          onChange={(chosen) => toggle(option.code, chosen)}
        />
      ))}

      {options
        .filter((option) => option.code in value)
        .map((option) => (
          <Select
            key={option.id}
            label={`${option.name} of the first variant`}
            value={value[option.code]!}
            options={option.values.map(({ code, name }) => ({
              value: code,
              label: name,
            }))}
            onChange={(code) => onChange({ ...value, [option.code]: code })}
          />
        ))}

      <small className="text-sm text-muted-foreground">
        This can't be changed later.
      </small>
    </fieldset>
  );
}
