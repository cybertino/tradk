import type { ResponseOf } from '@tradk/api';

import type { SmsLogRoutes } from './routes.js';

export type ListedSms = ResponseOf<
  SmsLogRoutes['listSentSms']
>['messages'][number];

/** An attempt that didn't send an SMS. */
export type Failure = ListedSms['failures'][number];
