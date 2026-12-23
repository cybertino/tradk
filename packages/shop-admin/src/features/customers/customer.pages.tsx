import {
  definePage,
  defineSectionSlot,
  defineSlot,
  ListPage,
  listQueryOf,
  type SectionSlot,
  type Slot,
} from '@tradk/admin-react';

import type { AnyAdminRoutes } from '../../contract.types.js';
import type { ShopAdminRoutes } from '../../routes.js';
import { CUSTOMERS } from '../../utils/navigation.js';
import {
  pluginFormSectionProps,
  pluginSectionProps,
} from '../../utils/plugins.js';
import { DefaultCustomerCard } from './components/CustomerCard.js';
import { CustomerDetail } from './components/CustomerDetail.js';
import type {
  BaseCustomer,
  BaseCustomerChanges,
  CustomerFormSectionProps,
  CustomerPages,
} from './customer.types.js';

const PATH = '/customers';

/** The pages about customers, for the app's contract: its plugins' columns are in the components' props. */
export function customerPages<R extends AnyAdminRoutes>(
  appRoutes: R,
): CustomerPages<R> {
  // Inside, only the shop's own fields matter
  const routes = appRoutes as unknown as ShopAdminRoutes;

  const CustomerCard = defineSlot('CustomerCard', DefaultCustomerCard);

  const CustomerFormSection = defineSectionSlot<
    CustomerFormSectionProps<BaseCustomer, BaseCustomerChanges>
  >('CustomerFormSection', ({ customer, ...form }, key) =>
    pluginFormSectionProps(customer, form, key),
  );

  const CustomerSection = defineSectionSlot<{ customer: BaseCustomer }>(
    'CustomerSection',
    ({ customer }, key) => pluginSectionProps(customer, key),
  );

  const customerList = definePage({
    path: PATH,
    nav: { section: CUSTOMERS, title: 'Customers' },
    source: routes.listCustomers,
    rows: 'customers',
    input: (location) => ({ query: listQueryOf(location) }),
    transform: ({ data, more }, location) => ({
      ...data,
      ...listQueryOf(location),
      more,
    }),

    component: ({ customers, ...list }) => (
      <ListPage title="Customers" path={PATH} {...list}>
        {customers.map((customer) => (
          <CustomerCard key={customer.id} customer={customer} />
        ))}
      </ListPage>
    ),
  });

  const customerDetail = definePage({
    path: `${PATH}/:id`,
    source: routes.getCustomer,
    input: ({ params }) => ({ params: { id: params.id! } }),
    transform: ({ data }) => ({ customer: data }),
    component: ({ customer }) => (
      <CustomerDetail
        customer={customer}
        routes={routes}
        FormSection={CustomerFormSection}
        Section={CustomerSection}
      />
    ),
  });

  return {
    pages: { customerList, customerDetail },
    slots: {
      CustomerCard: CustomerCard as Slot,
      CustomerFormSection: CustomerFormSection as SectionSlot,
      CustomerSection: CustomerSection as SectionSlot,
    },
  };
}
