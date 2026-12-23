import { emailLogRoutes } from '@tradk/email-log/routes';
import { shopAdminRoutes } from '@tradk/shop-admin/routes';
import { smsLogRoutes } from '@tradk/sms-log/routes';
import { z } from 'zod';

/** What the admin calls. Has no server code. Add the app's own routes here. */
export const adminRoutes = {
  // The plugins' fields, by the keys they have in `server/tradk.ts`
  ...shopAdminRoutes({
    customer: { loyalty: z.object({ points: z.int() }) },
    customerChanges: {
      loyalty: z.object({ points: z.int().nonnegative() }).optional(),
    },
  }),
  ...emailLogRoutes,
  ...smsLogRoutes,
};
