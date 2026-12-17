import { nextHandler } from '@tradk/next';

import { adminApi } from '../../../../server/adminApi';
import { tradk } from '../../../../server/tradk';

export const { GET, POST, PUT, PATCH, DELETE } = nextHandler(adminApi, {
  tradk,
  basePath: '/api/admin',
});
