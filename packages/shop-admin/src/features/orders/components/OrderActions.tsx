import { ConfirmButton, ErrorMessage, useAction } from '@tradk/admin-react';
import { useState } from 'react';

import { Section } from '../../../components/Section.js';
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

/** What can be done with an open order. Neither can be undone. */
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
    <Section>
      <div className="flex items-center gap-2">
        <ConfirmButton
          confirm="Complete and take from stock"
          disabled={running}
          onConfirm={() => close(complete)}
        >
          Complete order
        </ConfirmButton>

        <ConfirmButton
          confirm="Yes, cancel the order"
          disabled={running}
          onConfirm={() => close(cancel)}
        >
          Cancel order
        </ConfirmButton>
      </div>

      {error && <ErrorMessage message={error} />}
    </Section>
  );
}
