import {
  type PluginFormSectionProps,
  SidePanelGroup,
  SidePanelView,
  TextInput,
} from '@tradk/admin-react';
import { StarIcon } from 'lucide-react';

/** For `CustomerFormSection`: changes how many points a customer has, in a view of its own in the side panel. */
export function LoyaltyFormSection({
  value,
  onChange,
}: PluginFormSectionProps<{ points: number }>) {
  return (
    <SidePanelView title="Loyalty" icon={<StarIcon />}>
      <SidePanelGroup title="Balance">
        <TextInput
          label="Points"
          type="number"
          value={String(value.points)}
          onChange={(points) => onChange({ points: Number(points) })}
        />
      </SidePanelGroup>
    </SidePanelView>
  );
}
