import {
  definePage,
  defineSectionSlot,
  defineSlot,
  type SectionSlot,
  type Slot,
} from '@tradk/admin-react';

import { ListPage } from '../../components/ListPage.js';
import type { AnyAdminRoutes } from '../../contract.types.js';
import type { ShopAdminRoutes } from '../../routes.js';
import { SALES } from '../../utils/navigation.js';
import { pluginSectionProps } from '../../utils/plugins.js';
import { listQueryOf } from '../../utils/routes.js';
import { DefaultOrderCard } from './components/OrderCard.js';
import { OrderDetail } from './components/OrderDetail.js';
import type { BaseOrder, OrderPages } from './order.types.js';
import { statusFilter, statusIn } from './utils/statusFilter.js';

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
    nav: { section: SALES, title: 'Orders' },
    source: routes.listOrders,
    rows: 'orders',
    input: (location) => ({
      query: { ...listQueryOf(location), status: statusIn(location) },
    }),
    transform: ({ data, more }, location) => ({
      ...data,
      ...listQueryOf(location),
      status: statusIn(location),
      more,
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
