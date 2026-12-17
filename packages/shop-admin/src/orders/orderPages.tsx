import {
  definePage,
  defineSectionSlot,
  defineSlot,
  type PageLocation,
  type SectionSlot,
  type Slot,
} from '@tradk/admin-react';
import type { ShopAdminRoutes } from '../routes.js';
import type { ComponentType } from 'react';

import type { AnyAdminRoutes } from '../shared/contract.js';
import { listLocation, ListPage, type ListFilter } from '../shared/ListPage.js';
import { pluginSectionProps } from '../shared/pluginSections.js';
import { OrderActions } from './OrderActions.js';
import { DefaultOrderCard } from './OrderCard.js';
import { OrderCustomer } from './OrderCustomer.js';
import { OrderItems } from './OrderItems.js';
import type { BaseOrder, OrderPages } from './orders.types.js';
import { isStatus, placedAt, STATUS_LABELS } from './orderTexts.js';

const PATH = '/orders';

/** The pages about orders, for the app's contract: its plugins' columns are in the components' props. */
export function orderPages<R extends AnyAdminRoutes>(
  appRoutes: R,
): OrderPages<R> {
  // Inside, only the shop's own fields matter
  const routes = appRoutes as unknown as ShopAdminRoutes;

  const OrderCard = defineSlot('OrderCard', DefaultOrderCard);

  const OrderSection = defineSectionSlot<{ order: BaseOrder }>(
    'OrderSection',
    ({ order }, key) => pluginSectionProps(order, key),
  );

  const orderList = definePage({
    path: PATH,
    nav: { section: 'Sales', title: 'Orders' },
    source: routes.listOrders,
    input: (location) => ({
      query: { ...listLocation(location), status: statusIn(location) },
    }),
    transform: ({ data }, location) => ({
      ...data,
      ...listLocation(location),
      status: statusIn(location),
    }),

    component: ({ orders, status, ...list }) => (
      <ListPage
        title="Orders"
        path={PATH}
        filter={statusFilter(status)}
        {...list}
      >
        {orders.map((order) => (
          <OrderCard key={order.id} order={order} />
        ))}
      </ListPage>
    ),
  });

  const orderDetail = definePage({
    path: `${PATH}/:id`,
    source: routes.getOrder,
    input: ({ params }) => ({ params: { id: params.id! } }),
    transform: ({ data }) => ({ order: data }),
    component: ({ order }) => (
      <OrderDetail order={order} routes={routes} Section={OrderSection} />
    ),
  });

  return {
    pages: { orderList, orderDetail },
    slots: {
      OrderCard: OrderCard as Slot,
      OrderSection: OrderSection as SectionSlot,
    },
  };
}

/** The URL may have anything. */
function statusIn({ query }: PageLocation): BaseOrder['status'] | undefined {
  return isStatus(query.status) ? query.status : undefined;
}

function statusFilter(status: BaseOrder['status'] | undefined): ListFilter {
  return {
    name: 'status',
    label: 'Status',
    value: status,
    options: STATUS_LABELS,
  };
}

interface OrderDetailProps {
  order: BaseOrder;
  routes: ShopAdminRoutes;
  Section: ComponentType<{ order: BaseOrder }>;
}

function OrderDetail({ order, routes, Section }: OrderDetailProps) {
  return (
    <>
      <h1>Order #{order.number}</h1>

      <p className="tradk-muted">
        {STATUS_LABELS[order.status]}, placed {placedAt(order)}
      </p>

      <OrderItems order={order} />
      <OrderCustomer order={order} />
      <Section order={order} />
      <OrderActions order={order} routes={routes} />
    </>
  );
}
