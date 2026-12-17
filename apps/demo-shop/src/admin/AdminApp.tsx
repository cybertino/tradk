'use client';

import { Admin, baseSlots, defineRegistry } from '@tradk/admin-react';
import { LoyaltyFormSection } from '@tradk/loyalty/react';
import { createShopAdmin } from '@tradk/shop-admin/react';

import { adminRoutes } from '../contract/admin';
import { CustomerCard } from './CustomerCard';
import { fetchLastVisits } from './fetchLastVisits';

const shop = createShopAdmin(adminRoutes);

const registry = defineRegistry(
  { ...baseSlots, ...shop.slots },
  {
    // Other props than the shop's card has, and data that the list knows nothing about
    CustomerCard: {
      component: CustomerCard,

      getBatchProps: async (cards) => {
        const visits = await fetchLastVisits(
          cards.map(({ customer }) => customer.id),
        );

        return ({ customer }) => ({
          points: customer.loyalty.points,
          lastVisit: visits[customer.id],
        });
      },
    },

    // By the plugins' keys in `server/tradk.ts`
    CustomerFormSection: { loyalty: LoyaltyFormSection },
  },
);

export function AdminApp() {
  return (
    <Admin
      pages={shop.pages}
      registry={registry}
      apiUrl="/api/admin"
      basePath="/admin"
    />
  );
}
