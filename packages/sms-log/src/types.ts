import type { ResponseOf } from '@tradk/api';

import type { SmsLogRoutes } from './routes.js';

export type ListedSms = ResponseOf<
  SmsLogRoutes['listSentSms']
>['messages'][number];
