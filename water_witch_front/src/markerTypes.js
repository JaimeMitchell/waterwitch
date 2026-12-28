import L from 'leaflet';

export const markerColors = {
  Bottle: '#43475e',
  'Park Drinking Fountain': '#32751c',
  'Public Hose Bibb': '#007da6',
  'Public Fill Station': '#0068bc',
  'Non-Profit Hose Bibb': '#8653cb',
  'Non-Profit Fill Station': '#582594',
  'Private Hose Bibb': '#b95000',
  'Private Fill Station': '#c0292c',
};

export const locationTypes = Object.keys(markerColors);

// Counts belong to Leaflet clusters. Each pin represents a single stop.
const icons = new Map(locationTypes.map((type) => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="30" height="41">
    <path d="M15 40C13 36 1 24 1 15a14 14 0 1 1 28 0c0 9-12 21-14 25Z"
      fill="${markerColors[type]}" stroke="white" stroke-width="1.8"/>
    <circle cx="15" cy="15" r="5" fill="white"/>
  </svg>`;
  return [type, new L.Icon({
    iconUrl: 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg),
    iconSize: [30, 41], iconAnchor: [15, 41], popupAnchor: [0, -34],
  })];
}));

const defaultPin = new L.Icon.Default();
export const markerFor = (type) => icons.get(type) || defaultPin;
