import { baseSlots, defineComponents } from '@tradk/admin-react';
import { LoyaltyFormSection } from '@tradk/loyalty/react';
import { createShopAdmin } from '@tradk/shop-admin/react';

import { adminRoutes } from '../contract/admin';
import { CustomerCard } from './components/CustomerCard';
import { ShopLink } from './components/ShopLink';
import { fetchLastVisits } from './data/fetchLastVisits';

export const shop = createShopAdmin(adminRoutes);

export const components = defineComponents(
  { ...baseSlots, ...shop.slots },
  {
    HeaderActions: ShopLink,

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
