import { useState, useEffect, useMemo } from 'react';
import { MapContainer, TileLayer, GeoJSON, Marker, Popup, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';
import MarkerClusterGroup from 'react-leaflet-cluster';

import './App.css';
import Instructions from './components/Instructions';
import GeoCodeBar, { SearchResultMarker } from './components/GeoCodeBar';
import LocationMarker, { LocateMeControl } from './components/LocationMarker';
import FilterMenu from './components/FilterMenu';
import WaterForm from './components/WaterForm';
import axios from 'axios';

import { API_BASE_URL } from './api';
import { markerFor, pinOffsets } from './markerTypes';
import { markerTitle } from './places';

L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});

const MAX_ZOOM = 19;
const views = [
  { value: 'map', label: 'Map' },
  { value: 'form', label: 'Add Location' },
  { value: 'instructions', label: 'Helpful tips' },
];

// Opening a tool changes the space available to Leaflet without a window resize.
function MapSize() {
  const map = useMap();
  useEffect(() => {
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => map.invalidateSize({ debounceMoveend: true }));
    observer.observe(map.getContainer());
    return () => observer.disconnect();
  }, [map]);
  return null;
}

function FountainMarkers({ fountains }) {
  const map = useMap();
  const [atMaxZoom, setAtMaxZoom] = useState(() => map.getZoom() === MAX_ZOOM);
  useMapEvents({
    zoomend: ({ target }) => setAtMaxZoom(target.getZoom() === MAX_ZOOM),
  });

  // Keep coordinates stable when only the icons change at the last zoom step.
  const stops = useMemo(() => fountains.map((fountain) => ({
    ...fountain, position: [fountain.latitude, fountain.longitude],
  })), [fountains]);
  const markers = useMemo(() => {
    const offsets = atMaxZoom ? pinOffsets(stops.map(({ id, position }) => {
      const { x, y } = map.project(position, MAX_ZOOM);
      return { id, x, y };
    })) : new Map();
    return stops.map((fountain) => (
      <Marker
        key={fountain.id}
        position={fountain.position}
        icon={markerFor(fountain.type, Math.round(offsets.get(fountain.id) || 0))}
        alt={fountain.type}
        title={markerTitle(fountain)}
      >
        <Popup>
          Name: {markerTitle(fountain)} <br /> Details: {fountain.details}
          <br />
          Type: {fountain.type} <br /> Lat/Lon: <br />
          {fountain.latitude} <br />
          {fountain.longitude}
        </Popup>
      </Marker>
    ));
  }, [atMaxZoom, stops, map]);

  return (
    <MarkerClusterGroup
      chunkedLoading
      id='marker-cluster'
      animateAddingMarkers={false}
      maxClusterRadius={88}
      zoomToBoundsOnClick
      disableClusteringAtZoom={MAX_ZOOM}
      spiderfyOnMaxZoom={false}
    >
      {markers}
    </MarkerClusterGroup>
  );
}

function SavedNotice() {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setVisible(false), 4000);
    return () => clearTimeout(timer);
  }, []);
  return visible && (
    <p className='water-form-message is-success' role='status'>
      Your water stop has been added.
    </p>
  );
}

const App = () => {
  const [selectedType, setSelectedType] = useState('');
  const [selectedBorough, setSelectedBorough] = useState('');
  const [fountains, setFountains] = useState([]);
  const [lastAddedId, setLastAddedId] = useState(null);
  const [savedStop, setSavedStop] = useState(null);
  const [selectedOption, setSelectedOption] = useState('map');
  const [isFilterPanelOpen, setIsFilterPanelOpen] = useState(false);
  const [isSearchPanelOpen, setIsSearchPanelOpen] = useState(false);
  const [searchResult, setSearchResult] = useState(null);

  const handleFormSubmit = async (form) => {
    const { status, data } = await axios.post(`${API_BASE_URL}/fountains`, form);
    if (status === 204) return null;
    if (!data?.id || !Number.isFinite(data.latitude) || !Number.isFinite(data.longitude)) {
      throw new Error('Missing saved water stop');
    }
    setLastAddedId(data.id);
    setSavedStop(data);
    setSearchResult(null);
    setSelectedOption('map');
    return data;
  };

  // Show the saved pin immediately, even if the current filters exclude it.
  const mapStops = useMemo(() => {
    if (!savedStop || fountains.some(({ id }) => id === savedStop.id)) return fountains;
    return [...fountains, savedStop];
  }, [fountains, savedStop]);

  const changeMapSelection = (setValue) => (value) => {
    setSavedStop(null);
    setValue(value);
  };

  const requestUrl = useMemo(() => {
    let url = `${API_BASE_URL}/fountains`;
    if (selectedType) {
      url += `?type=${selectedType}`;
    }
    if (selectedBorough) {
      url += `${selectedType ? '&' : '?'}borough=${selectedBorough}`;
    }
    return url;
  }, [selectedType, selectedBorough]);

  // Reapply the current filters after a save, even if they changed during the POST.
  useEffect(() => {
    let current = true;
    const getFountains = async () => {
      const response = await axios.get(requestUrl);
      if (current) setFountains(response.data);
    };

    getFountains();
    return () => { current = false; };
  }, [requestUrl, lastAddedId]);

  return (
    <div className='app-shell'>
      <header className='app-header'>
        <div className='app-brand'>
          <div className='app-brand-mark' aria-hidden='true'>
            <svg viewBox='0 0 48 48' focusable='false'>
              <path d='M24 5C18 14 11 21 11 29a13 13 0 0 0 26 0c0-8-7-15-13-24Z' />
              <path d='M18 30a6 6 0 0 0 6 6' />
            </svg>
          </div>
          <div>
            <p className='app-eyebrow'>NYC COMMUNITY WATER MAP</p>
            <h1>WaterWitch</h1>
          </div>
        </div>
        <p className='app-header-note'>Find water. Share water.</p>
      </header>

      <nav className='app-navigation' aria-label='WaterWitch views'>
        {views.map(({ value, label }) => (
          <button
            type='button'
            key={value}
            className={selectedOption === value ? 'is-active' : ''}
            aria-pressed={selectedOption === value}
            onClick={() => {
              if (value !== 'map') setSavedStop(null);
              setSelectedOption(value);
            }}
          >
            {label}
          </button>
        ))}
      </nav>

      <main className='app-content'>
        {selectedOption === 'instructions' && (
          <Instructions className='fullscreen-component' />
        )}
        {selectedOption === 'form' && (
          <WaterForm
            className='fullscreen-component form'
            handleFormSubmit={handleFormSubmit}
            fountains={fountains}
          />
        )}
        {selectedOption === 'map' && (
          <section className='map-view' aria-label='Water stop map'>
            <div className='map-tools' role='group' aria-label='Map tools'>
              <button
                type='button'
                className={`map-tool-toggle${isFilterPanelOpen ? ' is-open' : ''}`}
                aria-controls='map-filter-panel'
                aria-expanded={isFilterPanelOpen}
                onClick={() => setIsFilterPanelOpen((open) => !open)}
              >
                <svg viewBox='0 0 24 24' aria-hidden='true' focusable='false'>
                  <path d='M4 7h7m4 0h5M4 17h3m4 0h9' />
                  <circle cx='13' cy='7' r='2' />
                  <circle cx='9' cy='17' r='2' />
                </svg>
                <span>Filters</span>
                <svg
                  className='map-tool-chevron'
                  viewBox='0 0 24 24'
                  aria-hidden='true'
                  focusable='false'
                >
                  <path d='m7 10 5 5 5-5' />
                </svg>
              </button>
              <button
                type='button'
                className={`map-tool-toggle${isSearchPanelOpen ? ' is-open' : ''}`}
                aria-controls='map-search-panel'
                aria-expanded={isSearchPanelOpen}
                onClick={() => setIsSearchPanelOpen((open) => !open)}
              >
                <svg viewBox='0 0 24 24' aria-hidden='true' focusable='false'>
                  <circle cx='10.8' cy='10.8' r='6.3' />
                  <path d='m15.4 15.4 4.1 4.1' />
                </svg>
                <span>Search</span>
                <svg
                  className='map-tool-chevron'
                  viewBox='0 0 24 24'
                  aria-hidden='true'
                  focusable='false'
                >
                  <path d='m7 10 5 5 5-5' />
                </svg>
              </button>
            </div>
            <div
              id='map-filter-panel'
              className='map-tool-panel'
              hidden={!isFilterPanelOpen}
            >
              <FilterMenu
                selectedType={selectedType}
                setSelectedType={changeMapSelection(setSelectedType)}
                selectedBorough={selectedBorough}
                setSelectedBorough={changeMapSelection(setSelectedBorough)}
              />
            </div>
            <div
              id='map-search-panel'
              className='map-tool-panel'
              hidden={!isSearchPanelOpen}
            >
              <GeoCodeBar fountains={fountains} onSelectResult={changeMapSelection(setSearchResult)} />
            </div>
            <div className='map'>
              <MapContainer
                key={lastAddedId}
                center={savedStop ? [savedStop.latitude, savedStop.longitude] : [40.7157, -73.8667]}
                zoom={savedStop ? MAX_ZOOM : 11}
                maxZoom={MAX_ZOOM}
                scrollWheelZoom
              >
                <TileLayer
                  maxZoom={MAX_ZOOM}
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                  url='https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'
                />
                <MapSize />
                <LocationMarker />
                <LocateMeControl />
                <SearchResultMarker result={searchResult} />
                <GeoJSON data={fountains} />
                <FountainMarkers fountains={mapStops} />
              </MapContainer>
              {savedStop && <SavedNotice />}
            </div>
          </section>
        )}
      </main>
    </div>
  );
};

export default App;
