import { PageTitle, SidePanelGroup } from '@tradk/admin-react';
import type { ComponentType } from 'react';

import type { ShopAdminRoutes } from '../../../routes.js';
import { Buyer } from '../../quotes/components/Buyer.js';
import { LineItems } from '../../quotes/components/LineItems.js';
import type { BaseOrder } from '../order.types.js';
import { placedAt } from '../utils/orderTexts.js';
import { OrderActions } from './OrderActions.js';
import { StatusBadge } from './StatusBadge.js';

export interface OrderDetailProps {
  order: BaseOrder;
  routes: ShopAdminRoutes;
  Section: ComponentType<{ order: BaseOrder }>;
}

export function OrderDetail({ order, routes, Section }: OrderDetailProps) {
  return (
    <>
      <PageTitle>Order #{order.number}</PageTitle>
      <OrderActions order={order} routes={routes} />

      <LineItems purchase={order} />

      <SidePanelGroup title="Status">
        <div>
          <StatusBadge status={order.status} />
        </div>
        <p className="text-muted-foreground">Placed {placedAt(order)}</p>
      </SidePanelGroup>

      <Buyer purchase={order} />

      {/* Last, so that its groups come after these in the side panel */}
      <Section order={order} />
    </>
  );
}
