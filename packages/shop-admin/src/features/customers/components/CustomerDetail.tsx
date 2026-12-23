import {
  PageTitle,
  SidePanelGroup,
  TextInput,
  useAction,
  useForm,
} from '@tradk/admin-react';
import type { ComponentType } from 'react';

import { PageForm } from '../../../components/PageForm.js';
import { PageFrame } from '../../../components/PageFrame.js';
import type { ShopAdminRoutes } from '../../../routes.js';
import type {
  BaseCustomer,
  BaseCustomerChanges,
  CustomerFormSectionProps,
} from '../customer.types.js';

export interface CustomerDetailProps {
  customer: BaseCustomer;
  routes: ShopAdminRoutes;
  FormSection: ComponentType<
    CustomerFormSectionProps<BaseCustomer, BaseCustomerChanges>
  >;
  Section: ComponentType<{ customer: BaseCustomer }>;
}

export function CustomerDetail({
  customer,
  routes,
  FormSection,
  Section,
}: CustomerDetailProps) {
  const { run, running } = useAction(routes.updateCustomer);
  const { changes, change, changed, errors, fail, reset } =
    useForm<BaseCustomerChanges>();
  const values = { ...customer, ...changes };

  async function save(): Promise<void> {
    const [, error] = await run({ params: { id: customer.id }, body: changes });

    if (error) {
      fail(error, { email: 'Another customer has this email.' });
    } else {
      reset();
    }
  }

  return (
    <>
      <PageTitle>{customer.name ?? customer.email ?? 'Customer'}</PageTitle>

      <PageFrame>
        <PageForm
          submit="Save"
          disabled={running}
          changed={changed}
          error={errors.form}
          onSubmit={save}
          onDiscard={reset}
        >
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

          <FormSection
            customer={customer}
            changes={changes}
            onChange={change}
          />
        </PageForm>

        <Section customer={customer} />
      </PageFrame>

      <SidePanelGroup title="Customer">
        Since{' '}
        {customer.createdAt.toLocaleDateString(undefined, {
          dateStyle: 'medium',
        })}
      </SidePanelGroup>
    </>
  );
}
