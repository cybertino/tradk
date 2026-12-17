import { Link } from '../Link.js';
import type { NavSection } from '../navigation.js';
import { defineSlot } from '../slot.js';

export interface NavPanelProps {
  navigation: NavSection[];
}

export function DefaultNavPanel({ navigation }: NavPanelProps) {
  return (
    <nav className="tradk-nav">
      {navigation.map(({ title, items }) => (
        <section key={title}>
          <h2>{title}</h2>

          {items.map((item) => (
            <Link key={item.path} to={item.path} current={item.active}>
              {item.title}
            </Link>
          ))}
        </section>
      ))}
    </nav>
  );
}

export const NavPanel = defineSlot('NavPanel', DefaultNavPanel);
