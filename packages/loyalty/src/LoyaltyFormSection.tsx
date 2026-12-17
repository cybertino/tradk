import { TextInput, type PluginFormSectionProps } from '@tradk/admin-react';

/** For `CustomerFormSection`: changes how many points a customer has. */
export function LoyaltyFormSection({
  value,
  onChange,
}: PluginFormSectionProps<{ points: number }>) {
  return (
    <TextInput
      label="Points"
      type="number"
      value={String(value.points)}
      onChange={(points) => onChange({ points: Number(points) })}
    />
  );
}
