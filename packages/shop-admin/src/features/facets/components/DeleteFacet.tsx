import { ConfirmButton, useAction, type useForm } from '@tradk/admin-react';
import { Trash2Icon } from 'lucide-react';

import type { ShopAdminRoutes } from '../../../routes.js';
import type { BaseListedFacet } from '../facet.types.js';
import { productsText } from '../utils/facetDraft.js';

interface DeleteFacetProps {
  facet: Pick<BaseListedFacet, 'id' | 'name' | 'productCount'>;
  route: ShopAdminRoutes['deleteFacet'];
  /** Only an icon, for a row of the list. */
  compact?: boolean;
  onDeleted(): void;
  /** A form's, which shows the error. */
  onError: ReturnType<typeof useForm>['fail'];
}

/** A button that says what's lost, and asks first. */
export function DeleteFacet({
  facet: { id, name, productCount },
  route,
  compact,
  onDeleted,
  onError,
}: DeleteFacetProps) {
  const { run, running } = useAction(route, { onSuccess: onDeleted });

  async function remove(): Promise<void> {
    const [, error] = await run({ params: { id } });

    if (error) {
      onError(error);
    }
  }

  return (
    <ConfirmButton
      icon={compact && <Trash2Icon />}
      compact={compact}
      question={
        productCount === 0
          ? `Delete "${name}"?`
          : `Delete "${name}", also from ${productsText(productCount)}?`
      }
      confirm="Delete with its values"
      intent="danger"
      disabled={running}
      onConfirm={remove}
    >
      {compact ? `Delete ${name}` : 'Delete facet'}
    </ConfirmButton>
  );
}
