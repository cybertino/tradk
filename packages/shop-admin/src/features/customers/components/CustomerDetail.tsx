import { TextInput, useAction, useForm } from '@tradk/admin-react';
import { Card } from '@tradk/admin-react/primitives';
import type { ComponentType, FormEvent } from 'react';

import { FormActions } from '../../../components/FormActions.js';
import { PageTitle } from '../../../components/PageTitle.js';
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
}

export function CustomerDetail({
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
      <PageTitle>{customer.name ?? customer.email ?? 'Customer'}</PageTitle>

      <Card className="max-w-2xl">
        <form className="grid gap-4" onSubmit={save}>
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
          <FormActions
            submit="Save"
            disabled={running || !changed}
            error={errors.form}
          />
        </form>
      </Card>
    </>
  );
}
