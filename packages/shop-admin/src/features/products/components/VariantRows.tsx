import { MoneyInput, TextInput } from '@tradk/admin-react';
import {
  Button as IconButton,
  cn,
  Switch,
} from '@tradk/admin-react/primitives';
import { PlusIcon, XIcon } from 'lucide-react';
import { type MouseEvent, useState } from 'react';

import { Section } from '../../../components/Section.js';
import { useIsNarrow } from '../../../hooks/useIsNarrow.js';
import { useVariantRows } from '../hooks/useVariantRows.js';
import {
  type DraftOption,
  type DraftVariant,
  skuOf,
  titleOf,
  type ValueIds,
  variantAt,
  type VariantFields,
} from '../utils/productDraft.js';
import { selectedAfter } from '../utils/selection.js';
import { HeadButton } from './HeadButton.js';
import { RowsPicker } from './RowsPicker.js';
import { StockInput } from './StockInput.js';
import { VariantLines } from './VariantLines.js';

interface VariantRowsProps {
  /** It has values. */
  option: DraftOption;
  variants: DraftVariant[];
  /** The product's slug, for the suggested SKUs. */
  slug: string;
  /** The ids of the selected variants. */
  selected: string[];
  onSelect(ids: string[]): void;
  /** Returns the ids of the new variants. */
  onCreate(places: ValueIds[]): string[];
  onChange(id: string, changes: VariantFields): void;
  onRemove(id: string): void;
}

/** The variants of a product with one option: a row for each value, with its fields if there's room for them. */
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
  const [element, narrow] = useIsNarrow();
  const { rows, missing } = useVariantRows([option], variants);

  function select(ids: string[]): void {
    setAdding(false);
    onSelect(ids);
  }

  const actions = (
    <RowsPicker
      options={[option]}
      missing={missing}
      onAdd={onCreate}
      open={adding}
      onOpenChange={setAdding}
    />
  );

  return (
    <Section title="Variants" actions={actions}>
      <div ref={element}>
        {narrow ? (
          <div className="overflow-hidden rounded-lg border bg-card shadow-panel">
            <VariantLines
              options={[option]}
              option={option}
              places={rows}
              variants={variants}
              selected={selected}
              onSelect={select}
              onCreate={(place) => select(onCreate([place]))}
            />
          </div>
        ) : (
          <RowsTable
            option={option}
            rows={rows}
            variants={variants}
            slug={slug}
            selected={selected}
            onSelect={select}
            onCreate={onCreate}
            onChange={onChange}
            onRemove={onRemove}
          />
        )}
      </div>
    </Section>
  );
}

interface RowsTableProps extends VariantRowsProps {
  rows: ValueIds[];
}

function RowsTable({
  option,
  rows,
  variants,
  slug,
  selected,
  onSelect,
  onCreate,
  onChange,
  onRemove,
}: RowsTableProps) {
  return (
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
            <th scope="col">Available</th>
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
  );
}

interface VariantRowProps {
  title: string;
  variant: DraftVariant;
  sku: string;
  selected: boolean;
  removable: boolean;
  onSelect(event: MouseEvent): void;
  onChange(changes: VariantFields): void;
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
          note={noteOf(variant)}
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
      <td className="w-28 min-w-28">
        <StockInput
          label={`Stock of ${title}`}
          placeholder="–"
          labelHidden
          value={variant.stock}
          onChange={(stock) => onChange({ stock })}
        />
      </td>
      <td className="w-16">
        <Switch
          aria-label={`${title} available`}
          checked={!variant.unavailable}
          onCheckedChange={(available) => onChange({ unavailable: !available })}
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

function noteOf({ active, unavailable }: DraftVariant): string | undefined {
  if (active === false) {
    return 'hidden';
  }

  return unavailable ? 'unavailable' : undefined;
}

/** A value that the product isn't sold with. */
function EmptyRow({ title, onCreate }: { title: string; onCreate(): void }) {
  return (
    <tr className="text-muted-foreground">
      <th scope="row" className="h-12 px-3! text-left">
        {title}
      </th>
      <td colSpan={5}>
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
