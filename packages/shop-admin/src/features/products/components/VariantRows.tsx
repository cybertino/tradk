import { Button, MoneyInput, TextInput } from '@tradk/admin-react';
import { Button as IconButton, cn } from '@tradk/admin-react/primitives';
import { PlusIcon, XIcon } from 'lucide-react';
import { type MouseEvent, useState } from 'react';

import { Section } from '../../../components/Section.js';
import { useVariantRows } from '../hooks/useVariantRows.js';
import {
  type DraftOption,
  type DraftVariant,
  skuOf,
  titleOf,
  type ValueIds,
  variantAt,
} from '../utils/productDraft.js';
import { selectedAfter } from '../utils/selection.js';
import { AddRow } from './AddRow.js';
import { HeadButton } from './HeadButton.js';
import { StockInput } from './StockInput.js';

type Changes = Partial<Pick<DraftVariant, 'sku' | 'price' | 'stock'>>;

interface VariantRowsProps {
  /** It has values. */
  option: DraftOption;
  variants: DraftVariant[];
  /** The product's address, for the suggested SKUs. */
  slug: string;
  /** The ids of the selected variants. */
  selected: string[];
  onSelect(ids: string[]): void;
  onCreate(places: ValueIds[]): void;
  onChange(id: string, changes: Changes): void;
  onRemove(id: string): void;
}

/** The variants of a new product with one option: a row for each value, with its fields. */
export function VariantRows({
  option,
  variants,
  slug,
  selected,
  onSelect,
  onCreate,
  onChange,
  onRemove,
}: VariantRowsProps) {
  const [adding, setAdding] = useState(false);
  const { rows, hasMore } = useVariantRows([option], variants);
  const missing = rows.filter((row) => !variantAt(variants, row));

  function add(row: ValueIds): void {
    if (!variantAt(variants, row)) {
      onCreate([row]);
    }
  }

  const actions = (
    <>
      {hasMore && !adding && (
        <Button onPress={() => setAdding(true)}>Add rows</Button>
      )}

      {missing.length > 1 && (
        <Button onPress={() => onCreate(missing)}>
          {`Create the other ${missing.length}`}
        </Button>
      )}
    </>
  );

  return (
    <Section title="Variants" actions={actions}>
      {hasMore && adding && (
        <AddRow
          options={[option]}
          onAdd={add}
          onClose={() => setAdding(false)}
        />
      )}

      <div className="overflow-x-auto rounded-md border bg-card shadow-panel">
        <table className="w-full border-collapse text-sm [&_td]:p-1.5 [&_th]:p-0 [&_th]:font-normal [&_tr+tr]:border-t">
          <thead>
            <tr className="border-b text-left text-xs text-muted-foreground [&>th+th]:px-1.5">
              <th scope="col">
                <HeadButton
                  name={option.name}
                  className="items-start px-3 font-normal"
                  onPress={() => onSelect(variants.map(({ id }) => id))}
                />
              </th>
              <th scope="col">SKU</th>
              <th scope="col">Price</th>
              <th scope="col">Stock</th>
              <th scope="col">
                <span className="sr-only">Remove</span>
              </th>
            </tr>
          </thead>

          <tbody>
            {rows.map((row) => {
              const variant = variantAt(variants, row);
              const title = titleOf([option], row);

              return variant ? (
                <VariantRow
                  key={variant.id}
                  title={title}
                  variant={variant}
                  sku={skuOf(variant, [option], slug)}
                  selected={selected.includes(variant.id)}
                  removable={variants.length > 1}
                  onSelect={(event) =>
                    onSelect(selectedAfter(event, variant.id, selected))
                  }
                  onChange={(changes) => onChange(variant.id, changes)}
                  onRemove={() => onRemove(variant.id)}
                />
              ) : (
                <EmptyRow
                  key={title}
                  title={title}
                  onCreate={() => onCreate([row])}
                />
              );
            })}
          </tbody>
        </table>
      </div>
    </Section>
  );
}

interface VariantRowProps {
  title: string;
  variant: DraftVariant;
  sku: string;
  selected: boolean;
  removable: boolean;
  onSelect(event: MouseEvent): void;
  onChange(changes: Changes): void;
  onRemove(): void;
}

function VariantRow({
  title,
  variant,
  sku,
  selected,
  removable,
  onSelect,
  onChange,
  onRemove,
}: VariantRowProps) {
  return (
    <tr className={cn(selected && 'bg-primary/20')}>
      <th scope="row">
        <HeadButton
          name={title}
          note={variant.unavailable ? 'unavailable' : undefined}
          pressed={selected}
          className="h-12 items-start px-3"
          onPress={onSelect}
        />
      </th>
      <td className="min-w-32">
        <TextInput
          label={`SKU of ${title}`}
          labelHidden
          value={sku}
          onChange={(value) => onChange({ sku: value })}
        />
      </td>
      <td className="w-24 min-w-24">
        <MoneyInput
          label={`Price of ${title}`}
          labelHidden
          value={variant.price}
          onChange={(price) => onChange({ price })}
        />
      </td>
      <td className="w-24 min-w-24">
        <StockInput
          label={`Stock of ${title}`}
          placeholder="–"
          labelHidden
          value={variant.stock}
          onChange={(stock) => onChange({ stock })}
        />
      </td>
      <td className="w-12">
        {removable && (
          <IconButton
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Remove variant ${title}`}
            onClick={onRemove}
          >
            <XIcon />
          </IconButton>
        )}
      </td>
    </tr>
  );
}

/** A value that the product isn't sold with. */
function EmptyRow({ title, onCreate }: { title: string; onCreate(): void }) {
  return (
    <tr className="text-muted-foreground">
      <th scope="row" className="h-12 px-3! text-left">
        {title}
      </th>
      <td colSpan={4}>
        <IconButton
          type="button"
          variant="ghost"
          size="sm"
          aria-label={`Create ${title}`}
          onClick={onCreate}
        >
          <PlusIcon />
          Add
        </IconButton>
      </td>
    </tr>
  );
}
