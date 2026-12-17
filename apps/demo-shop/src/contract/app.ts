import { createAppRoutes } from '@tradk/shop-api/app';

/** What the shop's pages call. In a file of its own, so visitors don't download the admin's routes. */
export const appRoutes = { ...createAppRoutes() };
