import { Button, useAdmin } from '@tradk/admin-react';

/** Goes to `path`, the page for a new product. */
export function NewProductButton({ path }: { path: string }) {
  const { navigate } = useAdmin();

  return (
    <Button intent="primary" onPress={() => navigate(path)}>
      New product
    </Button>
  );
}
