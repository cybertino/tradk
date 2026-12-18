import { Button } from '@tradk/admin-react/primitives';

/** To the shop itself, if there's room for it. It loads anew, without the admin's styles. */
export function ShopLink() {
  return (
    <Button variant="outline" className="max-sm:hidden" render={<a href="/" />}>
      View shop
    </Button>
  );
}
