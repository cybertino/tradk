import './admin.css';

import type { ReactNode } from 'react';

export const metadata = { title: 'Admin' };

export default function AdminLayout({ children }: { children: ReactNode }) {
  // The admin's theme is dark, with a background of its own for until the admin is drawn
  return <div className="dark min-h-screen bg-background">{children}</div>;
}
