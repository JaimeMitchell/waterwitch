import L from 'leaflet';
import { locationTypes, markerColors } from '../markerTypes';

const icons = new Map(locationTypes.map((type, index) => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="30" height="41">
    <path d="M15 40C13 36 1 24 1 15a14 14 0 1 1 28 0c0 9-12 21-14 25Z"
      fill="${markerColors[type]}" stroke="white" stroke-width="1.8"/>
    <text x="15" y="20" text-anchor="middle" fill="white"
      font-family="sans-serif" font-size="15" font-weight="bold">${index + 1}</text>
  </svg>`;
  return [type, new L.Icon({
    iconUrl: 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg),
    iconSize: [30, 41], iconAnchor: [15, 41], popupAnchor: [0, -34],
  })];
}));

const defaultPin = new L.Icon.Default();
export const markerFor = (type) => icons.get(type) || defaultPin;

export default function MarkerKey() {
  return (
    <ul className='marker-key' aria-label='Water stop color key'>
      {locationTypes.map((type, index) => (
        <li key={type}>
          <span style={{ backgroundColor: markerColors[type] }}>{index + 1}</span>
          {type}
        </li>
      ))}
    </ul>
  );
}
