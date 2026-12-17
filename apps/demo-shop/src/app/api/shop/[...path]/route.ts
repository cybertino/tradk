import { nextHandler } from '@tradk/next';

import { shopApi } from '../../../../server/shopApi';
import { tradk } from '../../../../server/tradk';

export const { GET, POST, PUT, PATCH, DELETE } = nextHandler(shopApi, {
  tradk,
  basePath: '/api/shop',
});
