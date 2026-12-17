import {
  definePage,
  defineSectionSlot,
  defineSlot,
  TextInput,
  useAction,
  useForm,
  type SectionSlot,
  type Slot,
} from '@tradk/admin-react';
import type { ShopAdminRoutes } from '../routes.js';
import type { ComponentType, FormEvent } from 'react';

import type { AnyAdminRoutes } from '../shared/contract.js';
import { FormActions } from '../shared/FormActions.js';
import { listLocation, ListPage } from '../shared/ListPage.js';
import { pluginFormSectionProps } from '../shared/pluginSections.js';
import { DefaultCustomerCard } from './CustomerCard.js';
import type {
  BaseCustomer,
  BaseCustomerChanges,
  CustomerFormSectionProps,
  CustomerPages,
} from './customers.types.js';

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

  const customerList = definePage({
    path: PATH,
    nav: { section: 'Sales', title: 'Customers' },
    source: routes.listCustomers,
    input: (location) => ({ query: listLocation(location) }),
    transform: ({ data }, location) => ({ ...data, ...listLocation(location) }),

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
      />
    ),
  });

  return {
    pages: { customerList, customerDetail },
    slots: {
      CustomerCard: CustomerCard as Slot,
      CustomerFormSection: CustomerFormSection as SectionSlot,
    },
  };
}

interface CustomerDetailProps {
  customer: BaseCustomer;
  routes: ShopAdminRoutes;
  FormSection: ComponentType<
    CustomerFormSectionProps<BaseCustomer, BaseCustomerChanges>
  >;
}

function CustomerDetail({
  customer,
  routes,
  FormSection,
}: CustomerDetailProps) {
  const { run, running } = useAction(routes.updateCustomer);
  const { changes, change, changed, errors, fail, reset } =
    useForm<BaseCustomerChanges>();
  const values = { ...customer, ...changes };

  async function save(event: FormEvent): Promise<void> {
    event.preventDefault();

    const [, error] = await run({ params: { id: customer.id }, body: changes });

    if (error) {
      fail(error, { email: 'Another customer has this email.' });
    } else {
      reset();
    }
  }

  return (
    <>
      <h1>{customer.name ?? customer.email ?? 'Customer'}</h1>

      <form className="tradk-form" onSubmit={save}>
        <TextInput
          label="Name"
          value={values.name ?? ''}
          error={errors.fields.name}
          onChange={(name) => change({ name: name || null })}
        />

        <TextInput
          label="Email"
          type="email"
          value={values.email ?? ''}
          error={errors.fields.email}
          onChange={(email) => change({ email: email || null })}
        />

        <TextInput
          label="Phone"
          type="tel"
          value={values.phone ?? ''}
          error={errors.fields.phone}
          onChange={(phone) => change({ phone: phone || null })}
        />

        <FormSection customer={customer} changes={changes} onChange={change} />
        <FormActions
          submit="Save"
          disabled={running || !changed}
          error={errors.form}
        />
      </form>
    </>
  );
}
