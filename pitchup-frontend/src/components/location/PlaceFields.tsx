import { Link2, MapPin, Signpost } from 'lucide-react-native';
import { Input } from '../ui';
import type { Place, PlaceErrors } from '../../lib/location';
import { CityField } from '../city/CityField';

interface Props {
  value: Place;
  onChange: (place: Place) => void;
  errors: PlaceErrors | null;
  groundLabel: string;
  /** shown under the ground, e.g. where its text came from */
  groundHint?: string;
  /** ground, area and city must be filled in */
  required?: boolean;
  /** the city can be emptied again */
  cityClearable?: boolean;
}

/** Ground, area, city and maps link: the same on every form that asks for a location. */
export function PlaceFields({ value, onChange, errors, groundLabel, groundHint, required, cityClearable }: Props) {
  return (
    <>
      <Input
        label={groundLabel}
        required={required}
        icon={MapPin}
        placeholder="e.g. Dream Arena"
        value={value.ground}
        onChangeText={(ground) => onChange({ ...value, ground })}
        maxLength={150}
        hint={groundHint}
        error={errors?.ground}
      />
      <Input
        label="Area or address"
        required={required}
        icon={Signpost}
        placeholder="e.g. Near Koral Chowk Interchange"
        value={value.area}
        onChangeText={(area) => onChange({ ...value, area })}
        maxLength={150}
        error={errors?.area}
      />
      <CityField
        value={value.city}
        onChange={(city) => onChange({ ...value, city })}
        required={required}
        clearable={cityClearable}
        error={errors?.city}
      />
      <Input
        label="Google Maps link (optional)"
        icon={Link2}
        placeholder="Paste a link"
        value={value.mapsLink}
        onChangeText={(mapsLink) => onChange({ ...value, mapsLink })}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        hint="In Google Maps, open the place, tap Share and copy the link."
        error={errors?.mapsLink}
      />
    </>
  );
}
