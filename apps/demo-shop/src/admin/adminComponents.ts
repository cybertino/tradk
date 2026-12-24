import { baseSlots, defineComponents } from '@tradk/admin-react';
import { emailLogPages } from '@tradk/email-log/react';
import { LoyaltyFormSection } from '@tradk/loyalty/react';
import { createShopAdmin } from '@tradk/shop-admin/react';
import { smsLogPages } from '@tradk/sms-log/react';

import { adminRoutes } from '../contract/admin';
import { CustomerCard } from './components/CustomerCard';
import { CustomerMessages } from './components/CustomerMessages';
import { OrderMessages } from './components/OrderMessages';
import { fetchLastVisits } from './data/fetchLastVisits';

export const shop = createShopAdmin(adminRoutes);

export const pages = {
  ...shop.pages,
  ...emailLogPages(adminRoutes),
  ...smsLogPages(adminRoutes),
};

export const components = defineComponents(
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

    CustomerSection: CustomerMessages,
    OrderSection: OrderMessages,

    // By the plugins' keys in `server/tradk.ts`
    CustomerFormSection: { loyalty: LoyaltyFormSection },
  },
);
