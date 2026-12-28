import WaterTypeSelect from './WaterTypeSelect';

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
      <label className='map-filter-field'>
        <span>Borough</span>
        <select
          value={selectedBorough}
          onChange={(event) => setSelectedBorough(event.target.value)}
        >
          <option value=''>All boroughs</option>
          <option value='Manhattan'>Manhattan</option>
          <option value='Brooklyn'>Brooklyn</option>
          <option value='Bronx'>Bronx</option>
          <option value='Queens'>Queens</option>
          <option value='Staten Island'>Staten Island</option>
        </select>
      </label>
    </div>
  </div>
);

export default FilterMenu;
