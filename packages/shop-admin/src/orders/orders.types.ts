import type { Page, SectionSlot, Slot } from '@tradk/admin-react';
import type { ResponseOf } from '@tradk/api';
import type { AdminRoutes } from '@tradk/shop-api/admin';

import type { AnyAdminRoutes, PluginSections } from '../shared/contract.js';

/** An order with its items and the columns of the app's plugins. */
export type OrderOf<R extends AnyAdminRoutes> = ResponseOf<R['getOrder']>;

/** An order as the list has it, without its items. */
export type ListedOrderOf<R extends AnyAdminRoutes> =
  ResponseOf<R['listOrders']> extends { orders: (infer O)[] } ? O : never;

/** What the shop's own components need. */
export type BaseOrder = OrderOf<AdminRoutes>;

export type BaseListedOrder = ListedOrderOf<AdminRoutes>;

/** The pages about orders, and the components in them that an app can replace. */
export interface OrderPages<R extends AnyAdminRoutes> {
  pages: { orderList: Page; orderDetail: Page };

  slots: {
    OrderCard: Slot<{ order: ListedOrderOf<R> }>;
    /** More about an order, e.g. a plugin's data. Empty in the shop. */
    OrderSection: SectionSlot<{ order: OrderOf<R> }, PluginSections<OrderOf<R>, BaseOrder>>;
  };
}
