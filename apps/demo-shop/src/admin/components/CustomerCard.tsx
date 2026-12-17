import { Link } from '@tradk/admin-react';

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
    <div className="tradk-card">
      <div>
        <Link to={`/customers/${customer.id}`}>
          {customer.name ?? customer.email ?? 'No name'}
        </Link>
        <small>
          {lastVisit ? `Last visit: ${lastVisit}` : 'Never visited'}
        </small>
      </div>

      <strong>{points} points</strong>
    </div>
  );
}
