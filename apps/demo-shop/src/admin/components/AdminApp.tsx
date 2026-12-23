'use client';

import { Admin } from '@tradk/admin-react';

import { components, pages } from '../adminComponents';
import { uploadFile } from '../data/uploadFile';

export function AdminApp() {
  return (
    <Admin
      title="Demo shop"
      pages={pages}
      components={components}
      apiUrl="/api/admin"
      basePath="/admin"
      uploadFile={uploadFile}
    />
  );
}
