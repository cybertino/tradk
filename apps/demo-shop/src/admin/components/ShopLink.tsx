import { buttonVariants } from '@tradk/admin-react/primitives';

/** To the shop itself. It loads anew, without the admin's styles. */
export function ShopLink() {
  return (
    <a href="/" className={buttonVariants({ variant: 'outline' })}>
      View shop
    </a>
  );
}
