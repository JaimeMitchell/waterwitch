import FilterSelect from './FilterSelect';
import { locationTypes, markerColors } from '../markerTypes';

const types = locationTypes.map((value) => ({
  value,
  // Display "Bib" while preserving the stored "Bibb" in submissions and filters.
  label: value.replace(/Bibb$/, 'Bib'),
  color: markerColors[value],
}));
const filterTypes = [{ value: '', label: 'All types' }, ...types];

export default function WaterTypeSelect({ value, onChange, required = false }) {
  return (
    <FilterSelect
      id='water-type'
      label={required ? 'What kind of water stop?' : 'Water type'}
      options={required ? types : filterTypes}
      placeholder='Select water type'
      required={required}
      value={value}
      onChange={onChange}
    />
  );
}
