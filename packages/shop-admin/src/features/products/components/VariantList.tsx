import {
  Button,
  ConfirmButton,
  ErrorMessage,
  formatMoney,
  useAction,
  useForm,
} from '@tradk/admin-react';
import {
  Badge,
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from '@tradk/admin-react/primitives';
import { type ComponentType, useState } from 'react';

import { Section } from '../../../components/Section.js';
import type { ShopAdminRoutes } from '../../../routes.js';
import type {
  BaseProduct,
  BaseVariant,
  BaseVariantChanges,
  VariantFormSectionProps,
} from '../product.types.js';
import { VariantForm } from './VariantForm.js';

export interface VariantListProps {
  product: BaseProduct;
  routes: ShopAdminRoutes;
  FormSection: ComponentType<
    VariantFormSectionProps<BaseVariant, BaseVariantChanges>
  >;
}

const TAKEN = { sku: 'Another variant has this SKU.' };

/** What staff can do about what the shop refuses. */
const MESSAGES: Record<string, string> = {
  IN_USE: "It's in carts or orders, so it can't be deleted. Hide it instead.",
  LAST_VARIANT: "A product needs a variant, so its last one can't be deleted.",
  LIST_CHANGED: 'The variants have changed in the meantime. Try again.',
  VARIANT_OPTIONS_TAKEN: 'Another variant has the same options.',
};

interface Refused {
  code: string;
  message: string;
}

function explained<E extends Refused>(error: E): Refused {
  return { ...error, message: MESSAGES[error.code] ?? error.message };
}

/** A product's variants, each changed and saved on its own. */
export function VariantList({
  product,
  routes,
  FormSection,
}: VariantListProps) {
  /** The id of the variant that's being changed, or `new`. */
  const [editing, setEditing] = useState<string | null>(null);
  const [error, setError] = useState<string>();
  const close = () => setEditing(null);

  return (
    <Section
      title="Variants"
      actions={
        product.options.length > 0 &&
        editing !== 'new' && (
          <Button onPress={() => setEditing('new')}>Add variant</Button>
        )
      }
    >
      {error && <ErrorMessage message={error} />}

      <ItemGroup>
        {product.variants.map((variant) =>
          editing === variant.id ? (
            <ChangeVariant
              key={variant.id}
              product={product}
              variant={variant}
              routes={routes}
              FormSection={FormSection}
              onClose={close}
            />
          ) : (
            <VariantRow
              key={variant.id}
              product={product}
              variant={variant}
              routes={routes}
              onEdit={() => setEditing(variant.id)}
              onError={setError}
            />
          ),
        )}
      </ItemGroup>

      {editing === 'new' && (
        <AddVariant product={product} routes={routes} onClose={close} />
      )}

      {product.options.length === 0 && (
        <p className="text-sm text-muted-foreground">
          This product has no options, so it has one variant.
        </p>
      )}
    </Section>
  );
}

interface VariantRowProps {
  product: BaseProduct;
  variant: BaseVariant;
  routes: ShopAdminRoutes;
  onEdit(): void;
  /** `undefined` when the last attempt worked. */
  onError(message: string | undefined): void;
}

function VariantRow({
  product,
  variant,
  routes,
  onEdit,
  onError,
}: VariantRowProps) {
  const reorder = useAction(routes.reorderVariants);
  const remove = useAction(routes.deleteVariant);
  const ids = product.variants.map(({ id }) => id);
  const position = ids.indexOf(variant.id);
  const title = titleOf(product, variant);

  async function moveUp(): Promise<void> {
    const before = ids.slice(0, position - 1);
    const after = ids.slice(position - 1).filter((id) => id !== variant.id);
    const [, error] = await reorder.run({
      params: { id: product.id },
      body: { ids: [...before, variant.id, ...after] },
    });

    onError(error && explained(error).message);
  }

  async function removeIt(): Promise<void> {
    const [, error] = await remove.run({ params: { id: variant.id } });

    onError(error && explained(error).message);
  }

  return (
    <Item role="group" aria-label={title}>
      <ItemContent>
        <ItemTitle>{title}</ItemTitle>
        <ItemDescription>
          {variant.sku} · {stockOf(variant)}
        </ItemDescription>
      </ItemContent>

      <ItemActions>
        {!variant.active && <Badge variant="outline">Hidden</Badge>}
        <span className="tabular-nums">{formatMoney(variant.price)}</span>
      </ItemActions>

      <ItemActions>
        <Button disabled={position === 0 || reorder.running} onPress={moveUp}>
          Move up
        </Button>
        <Button onPress={onEdit}>Edit</Button>
        <ConfirmButton
          confirm="Delete for good"
          disabled={remove.running}
          onConfirm={removeIt}
        >
          Delete
        </ConfirmButton>
      </ItemActions>
    </Item>
  );
}

interface ChangeVariantProps extends VariantListProps {
  variant: BaseVariant;
  onClose(): void;
}

function ChangeVariant({
  product,
  variant,
  routes,
  FormSection,
  onClose,
}: ChangeVariantProps) {
  const { run, running } = useAction(routes.updateVariant, {
    onSuccess: onClose,
  });
  const form = useForm<BaseVariantChanges>();

  async function save(): Promise<void> {
    const [, error] = await run({
      params: { id: variant.id },
      body: form.changes,
    });

    if (error) {
      form.fail({ ...error, ...explained(error) }, TAKEN);
    }
  }

  return (
    <VariantForm
      product={product}
      variant={variant}
      form={form}
      submit="Save variant"
      running={running}
      onSubmit={save}
      onCancel={onClose}
    >
      <FormSection
        variant={variant}
        changes={form.changes}
        onChange={form.change}
      />
    </VariantForm>
  );
}

function AddVariant({
  product,
  routes,
  onClose,
}: Pick<VariantListProps, 'product' | 'routes'> & { onClose(): void }) {
  const { run, running } = useAction(routes.createVariant, {
    onSuccess: onClose,
  });
  const form = useForm<BaseVariantChanges>();

  async function add(): Promise<void> {
    // The form can't be sent without them
    const { sku = '', price = 0, ...others } = form.changes;
    const [, error] = await run({
      params: { id: product.id },
      body: { ...others, sku, price },
    });

    if (error) {
      form.fail({ ...error, ...explained(error) }, TAKEN);
    }
  }

  return (
    <VariantForm
      product={product}
      form={form}
      submit="Add"
      running={running}
      onSubmit={add}
      onCancel={onClose}
    />
  );
}

/** "Red / M", in the order of the product's options. */
function titleOf({ name, options }: BaseProduct, variant: BaseVariant): string {
  const values = options.map(
    ({ option }) =>
      variant.optionValues.find(({ optionId }) => optionId === option.id)?.name,
  );

  return variant.name ?? (values.join(' / ') || name);
}

function stockOf({ stock, reserved }: BaseVariant): string {
  if (stock === null) {
    return 'stock not tracked';
  }

  return reserved > 0
    ? `${stock} in stock, ${reserved} of them ordered`
    : `${stock} in stock`;
}
