import type { OrderConfirmationProps } from './OrderConfirmation.tsx';

const siteUrl = 'http://localhost:3100';

const mug = {
  name: 'Stoneware mug',
  variantName: 'Blue',
  quantity: 2,
  total: 2400,
};

const order: OrderConfirmationProps['order'] = {
  number: 1042,
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  address: '12 Analytical Street',
  city: 'London',
  postalCode: 'N1 9GU',
  country: 'GB',
  currency: 'EUR',
  total: 2900,
  items: [
    mug,
    { name: 'Delivery', variantName: null, quantity: 1, total: 500 },
  ],
};

export const orderConfirmationSamples = {
  typical: { siteUrl, order },

  withoutAddress: {
    siteUrl,
    order: {
      ...order,
      name: null,
      address: null,
      city: null,
      postalCode: null,
      country: null,
      total: 2400,
      items: [mug],
    },
  },

  manyItems: {
    siteUrl,
    order: {
      ...order,
      total: 12 * 2400,
      items: Array.from({ length: 12 }, (_, index) => ({
        ...mug,
        name: `A product with quite a long name, number ${index + 1}`,
      })),
    },
  },
} satisfies Record<string, OrderConfirmationProps>;
