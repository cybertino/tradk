import { PageTitle, SidePanelGroup } from '@tradk/admin-react';
import type { ComponentType } from 'react';

import type { ShopAdminRoutes } from '../../../routes.js';
import type { BaseOrder } from '../order.types.js';
import { placedAt } from '../utils/orderTexts.js';
import { OrderActions } from './OrderActions.js';
import { OrderCustomer } from './OrderCustomer.js';
import { OrderItems } from './OrderItems.js';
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

      <OrderItems order={order} />
      <Section order={order} />

      <SidePanelGroup title="Status">
        <StatusBadge status={order.status} />
        <p className="text-muted-foreground">Placed {placedAt(order)}</p>
        <OrderActions order={order} routes={routes} />
      </SidePanelGroup>

      <OrderCustomer order={order} />
    </>
  );
}
