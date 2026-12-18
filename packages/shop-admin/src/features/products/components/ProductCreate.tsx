import {
  Checkbox,
  MoneyInput,
  Select,
  TextInput,
  useAction,
  useAdmin,
  useForm,
} from '@tradk/admin-react';
import { Card } from '@tradk/admin-react/primitives';
import { type FormEvent, useState } from 'react';

import { FormActions } from '../../../components/FormActions.js';
import { PageTitle } from '../../../components/PageTitle.js';
import type { ShopAdminRoutes } from '../../../routes.js';
import type { BaseFacet } from '../product.types.js';
import { slugOf } from '../utils/slugOf.js';

interface NewProductFields {
  name: string;
  slug: string;
  sku: string;
  price: number | null;
}

interface ProductCreateProps {
  facets: BaseFacet[];
  route: ShopAdminRoutes['createProduct'];
}

/** Asks for what a product can't be without: its name, options and first variant. */
export function ProductCreate({ facets, route }: ProductCreateProps) {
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
      optionValueIds: Object.values(optionValues),
    };
    const [, error] = await run({
      body: {
        name,
        slug,
        optionFacetIds: Object.keys(optionValues),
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

      <Card className="max-w-2xl">
        <form className="grid gap-4" onSubmit={create}>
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
            facets={facets}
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
      </Card>
    </>
  );
}

/** The first variant's value for each facet that's an option; empty until it's chosen. */
type OptionValues = Record<string, string>;

interface OptionFieldsProps {
  facets: BaseFacet[];
  value: OptionValues;
  onChange(value: OptionValues): void;
}

function OptionFields({ facets, value, onChange }: OptionFieldsProps) {
  if (facets.length === 0) {
    return null;
  }

  function toggle(facetId: string, chosen: boolean): void {
    const { [facetId]: _, ...others } = value;

    onChange(chosen ? { ...others, [facetId]: '' } : others);
  }

  return (
    <fieldset className="grid gap-4 rounded-md border p-4">
      <legend className="px-1 text-sm font-medium">Variants differ by</legend>

      {facets.map((facet) => (
        <Checkbox
          key={facet.id}
          label={facet.name}
          checked={facet.id in value}
          onChange={(chosen) => toggle(facet.id, chosen)}
        />
      ))}

      {facets
        .filter((facet) => facet.id in value)
        .map((facet) => (
          <Select
            key={facet.id}
            label={`${facet.name} of the first variant`}
            value={value[facet.id]!}
            options={facet.values.map(({ id, name }) => ({
              value: id,
              label: name,
            }))}
            onChange={(id) => onChange({ ...value, [facet.id]: id })}
          />
        ))}

      <small className="text-sm text-muted-foreground">
        This can't be changed later.
      </small>
    </fieldset>
  );
}
