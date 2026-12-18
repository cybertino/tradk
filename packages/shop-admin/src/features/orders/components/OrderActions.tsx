import {
  ConfirmButton,
  ErrorMessage,
  PageActions,
  useAction,
} from '@tradk/admin-react';
import { BanIcon, PackageCheckIcon } from 'lucide-react';
import { useState } from 'react';

import type { ShopAdminRoutes } from '../../../routes.js';
import type { BaseOrder } from '../order.types.js';

/** For when someone else was first. */
const CLOSED_MESSAGES: Record<string, string> = {
  ORDER_COMPLETED: "It's completed by now. Reload the page.",
  ORDER_CANCELLED: "It's cancelled by now. Reload the page.",
};

interface OrderActionsProps {
  order: BaseOrder;
  routes: ShopAdminRoutes;
}

/** What can be done with an open order, in the header. Neither can be undone. */
export function OrderActions({ order, routes }: OrderActionsProps) {
  const complete = useAction(routes.completeOrder);
  const cancel = useAction(routes.cancelOrder);
  const [error, setError] = useState<string>();
  const running = complete.running || cancel.running;

  if (order.status !== 'open') {
    return null;
  }

  async function close(action: typeof complete | typeof cancel): Promise<void> {
    const [, failed] = await action.run({ params: { id: order.id } });

    setError(failed && (CLOSED_MESSAGES[failed.code] ?? failed.message));
  }

  return (
    <>
      <PageActions>
        <ConfirmButton
          icon={<PackageCheckIcon />}
          question="Complete the order?"
          confirm="Complete and take from stock"
          disabled={running}
          onConfirm={() => close(complete)}
        >
          Complete
        </ConfirmButton>

        <ConfirmButton
          icon={<BanIcon />}
          question="Cancel the order?"
          confirm="Yes, cancel the order"
          disabled={running}
          onConfirm={() => close(cancel)}
        >
          Cancel
        </ConfirmButton>
      </PageActions>

      {error && <ErrorMessage message={error} />}
    </>
  );
}
