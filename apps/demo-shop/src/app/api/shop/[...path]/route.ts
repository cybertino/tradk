import { nextHandler } from '@tradk/next';

import { appApi } from '../../../../server/appApi';
import { tradk } from '../../../../server/tradk';

export const { GET, POST, PUT, PATCH, DELETE } = nextHandler(appApi, { tradk, basePath: '/api/shop' });
