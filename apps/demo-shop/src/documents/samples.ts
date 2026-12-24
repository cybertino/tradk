import type { OrderSummaryProps } from './OrderSummary.tsx';
import type { QuoteProps } from './Quote.tsx';
import type { Sale, SaleItem } from './document.types.ts';

const mug: SaleItem = {
  name: 'Stoneware mug',
  variantName: 'Blue',
  sku: 'MUG-BLUE',
  quantity: 2,
  unitPrice: 1200,
  total: 2400,
};

const typical: Sale = {
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  phone: '+61491570156',
  address: '12 Analytical Street',
  city: 'Sydney',
  region: 'NSW',
  postalCode: '2000',
  country: 'AU',
  note: 'Please leave it at the door.',
  currency: 'EUR',
  total: 2900,
  createdAt: new Date('2026-12-24T03:00:00Z'),
  items: [
    mug,
    {
      name: 'Delivery',
      variantName: null,
      sku: null,
      quantity: 1,
      unitPrice: 500,
      total: 500,
    },
  ],
};

const manyItems: Sale = {
  ...typical,
  total: 40 * 2400,
  items: Array.from({ length: 40 }, (_, index) => ({
    ...mug,
    name: `A product with quite a long name, number ${index + 1}`,
  })),
};

/** Of letters that the fonts built in PDFs don't have. */
const otherLetters: Sale = {
  ...typical,
  name: 'Łukasz Żółć, Анна Иванова, Ελένη',
};

const sales = { typical, manyItems, otherLetters };

type Samples<T> = Record<keyof typeof sales, T>;

function samplesOf<T>(sample: (sale: Sale) => T): Samples<T> {
  return {
    typical: sample(typical),
    manyItems: sample(manyItems),
    otherLetters: sample(otherLetters),
  };
}

export const quoteSamples = samplesOf<QuoteProps>((sale) => ({
  quote: {
    ...sale,
    id: '3f2b8c1e-5d0a-4e7b-9a43-6c1d2e8f0b57',
    expiresAt: new Date('2027-01-07T03:00:00Z'),
  },
}));

export const orderSamples = samplesOf<OrderSummaryProps>((sale) => ({
  order: { ...sale, number: 1042 },
}));
