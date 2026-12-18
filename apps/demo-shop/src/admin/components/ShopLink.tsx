import { HeaderButton } from '@tradk/admin-react/primitives';
import { StoreIcon } from 'lucide-react';

/** To the shop itself, if there's room for it. It loads anew, without the admin's styles. */
export function ShopLink() {
  return (
    <HeaderButton className="max-sm:hidden" render={<a href="/" />}>
      <StoreIcon />
      View shop
    </HeaderButton>
  );
}
