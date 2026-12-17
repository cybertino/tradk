import type { Page, SectionSlot, Slot } from '@tradk/admin-react';
import type { ResponseOf } from '@tradk/api';

import type { AnyAdminRoutes, PluginSections } from '../../contract.types.js';
import type { ShopAdminRoutes } from '../../routes.js';

/** An order with its items and the columns of the app's plugins. */
export type OrderOf<R extends AnyAdminRoutes> = ResponseOf<R['getOrder']>;

/** An order as the list has it, without its items. */
export type ListedOrderOf<R extends AnyAdminRoutes> =
  ResponseOf<R['listOrders']> extends { orders: (infer O)[] } ? O : never;

/** What the shop's own components need. */
export type BaseOrder = OrderOf<ShopAdminRoutes>;

export type BaseListedOrder = ListedOrderOf<ShopAdminRoutes>;

/** The pages about orders, and the components in them that an app can replace. */
export interface OrderPages<R extends AnyAdminRoutes> {
  pages: { orderList: Page; orderDetail: Page };

  slots: {
    OrderCard: Slot<{ order: ListedOrderOf<R> }>;
    /** More about an order, e.g. a plugin's data. Empty in the shop. */
    OrderSection: SectionSlot<
      { order: OrderOf<R> },
      PluginSections<OrderOf<R>, BaseOrder>
    >;
  };
}
