import { Link } from '@tradk/admin-react';
import {
  Badge,
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemTitle,
} from '@tradk/admin-react/primitives';

interface CustomerCardProps {
  customer: { id: string; name: string | null; email: string | null };
  points: number;
  lastVisit: string | undefined;
}

export function CustomerCard({
  customer,
  points,
  lastVisit,
}: CustomerCardProps) {
  return (
    <Item variant="outline">
      <ItemContent>
        <ItemTitle>
          <Link to={`/customers/${customer.id}`}>
            {customer.name ?? customer.email ?? 'No name'}
          </Link>
        </ItemTitle>
        <ItemDescription>
          {lastVisit ? `Last visit: ${lastVisit}` : 'Never visited'}
        </ItemDescription>
      </ItemContent>

      <ItemActions>
        <Badge>{points} points</Badge>
      </ItemActions>
    </Item>
  );
}
