import type { Page, SectionSlot, Slot } from '@tradk/admin-react';
import type { ResponseOf } from '@tradk/api';

import type {
  AnyAdminRoutes,
  BodyOf,
  FormSectionProps,
  PluginFormSections,
  PluginSections,
} from '../../contract.types.js';
import type { ShopAdminRoutes } from '../../routes.js';

/** A customer with the columns of the app's plugins. */
export type CustomerOf<R extends AnyAdminRoutes> = ResponseOf<R['getCustomer']>;

/** What can be changed, also the plugins' data. */
export type CustomerChangesOf<R extends AnyAdminRoutes> = BodyOf<
  R['updateCustomer']
>;

/** What the shop's own components need. */
export type BaseCustomer = CustomerOf<ShopAdminRoutes>;

export type BaseCustomerChanges = CustomerChangesOf<ShopAdminRoutes>;

export interface CustomerFormSectionProps<
  TCustomer,
  TChanges,
> extends FormSectionProps<TChanges> {
  customer: TCustomer;
}

/** The pages about customers, and the components in them that an app can replace. */
export interface CustomerPages<R extends AnyAdminRoutes> {
  pages: { customerList: Page; customerDetail: Page };

  slots: {
    CustomerCard: Slot<{ customer: CustomerOf<R> }>;
    CustomerFormSection: SectionSlot<
      CustomerFormSectionProps<CustomerOf<R>, CustomerChangesOf<R>>,
      PluginFormSections<
        CustomerOf<R>,
        CustomerChangesOf<R>,
        BaseCustomerChanges
      >
    >;
    /** More about a customer, below the form. Empty in the shop. */
    CustomerSection: SectionSlot<
      { customer: CustomerOf<R> },
      PluginSections<CustomerOf<R>, BaseCustomer>
    >;
  };
}
