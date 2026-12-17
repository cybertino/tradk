import '@tradk/admin-react/styles.css';

import type { ReactNode } from 'react';

export const metadata = { title: 'Admin' };

export default function AdminLayout({ children }: { children: ReactNode }) {
  return children;
}
