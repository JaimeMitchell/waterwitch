import React, { useCallback, useEffect, useState } from 'react';
import { Marker, Popup, useMap } from 'react-leaflet';
import PlaceAutocomplete from './PlaceAutocomplete';

const GeoCodeBar = ({ fountains, onSelectResult }) => {
  const [query, setQuery] = useState('');
  const selectResult = useCallback((place) => {
    setQuery(place.label);
    onSelectResult(place);
  }, [onSelectResult]);

  return (
    <div className='map-search-panel'>
      <PlaceAutocomplete
        mapSearch
        id='map-address-search'
        value={query}
        placeholder='Street, park, or landmark'
        fountains={fountains}
        onChange={(event) => setQuery(event.target.value)}
        onSelect={selectResult}
      />
    </div>
  );
};

export const SearchResultMarker = ({ result }) => {
  const map = useMap();

  useEffect(() => {
    if (result) {
      map.flyTo([result.latitude, result.longitude], 16, { duration: 0.65 });
    }
  }, [map, result]);

  return result ? (
    <Marker position={[result.latitude, result.longitude]}>
      <Popup>
        {result.label}
        <br />
        {result.latitude}, {result.longitude}
      </Popup>
    </Marker>
  ) : null;
};

export default GeoCodeBar;
