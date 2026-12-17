import '../../shop/components/shop.css';

import Link from 'next/link';
import type { ReactNode } from 'react';

import { ShopProviders } from '../../shop/components/ShopProviders';

export const metadata = { title: 'Shop' };

export default function ShopLayout({ children }: { children: ReactNode }) {
  return (
    <ShopProviders>
      <header className="shop-header">
        <Link href="/">Shop</Link>
        <Link href="/cart">Cart</Link>
      </header>

      <main className="shop-main">{children}</main>
    </ShopProviders>
  );
}
