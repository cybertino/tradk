'use client';

import { Admin } from '@tradk/admin-react';

import { registry, shop } from '../registry';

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
