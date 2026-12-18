'use client';

import { Admin } from '@tradk/admin-react';

import { components, shop } from '../adminComponents';

export function AdminApp() {
  return (
    <Admin
      title="Demo shop"
      pages={shop.pages}
      components={components}
      apiUrl="/api/admin"
      basePath="/admin"
    />
  );
}
