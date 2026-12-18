import type { ComponentType } from 'react';

import { PageTitle } from '../../../components/PageTitle.js';
import type { ShopAdminRoutes } from '../../../routes.js';
import type { BaseOrder } from '../order.types.js';
import { placedAt, STATUS_LABELS } from '../utils/orderTexts.js';
import { OrderActions } from './OrderActions.js';
import { OrderCustomer } from './OrderCustomer.js';
import { OrderItems } from './OrderItems.js';

export interface OrderDetailProps {
  order: BaseOrder;
  routes: ShopAdminRoutes;
  Section: ComponentType<{ order: BaseOrder }>;
}

export function OrderDetail({ order, routes, Section }: OrderDetailProps) {
  return (
    <>
      <PageTitle>Order #{order.number}</PageTitle>

      <p className="-mt-4 text-muted-foreground">
        {STATUS_LABELS[order.status]}, placed {placedAt(order)}
      </p>

      <OrderItems order={order} />
      <OrderCustomer order={order} />
      <Section order={order} />
      <OrderActions order={order} routes={routes} />
    </>
  );
}
