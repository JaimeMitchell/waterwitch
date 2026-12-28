import FilterSelect from './FilterSelect';
import WaterTypeSelect from './WaterTypeSelect';
import { boroughs } from '../places';

const boroughOptions = [
  { value: '', label: 'All boroughs' },
  ...boroughs.map((value) => ({ value, label: value })),
];

const FilterMenu = ({
  selectedType,
  setSelectedType,
  selectedBorough,
  setSelectedBorough,
}) => (
  <div className='map-filter-bar' role='group' aria-label='Filter water stops'>
    <div className='map-filter-intro'>
      <span className='map-filter-label'>Explore</span>
      <span className='map-filter-description'>Filter water stops</span>
    </div>
    <div className='map-filter-fields'>
      <WaterTypeSelect value={selectedType} onChange={setSelectedType} />
      <FilterSelect
        id='borough'
        label='Borough'
        options={boroughOptions}
        value={selectedBorough}
        onChange={setSelectedBorough}
      />
    </div>
  </div>
);

export default FilterMenu;
