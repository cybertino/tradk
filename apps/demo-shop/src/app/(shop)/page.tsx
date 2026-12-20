import { Suspense } from 'react';

import { ProductList } from '../../shop/components/ProductList';

export default function HomePage() {
  return (
    // What's shown depends on the URL, which a page that's built ahead doesn't know
    <Suspense>
      <ProductList />
    </Suspense>
  );
}
