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
export const markerFor = (type, offset = 0) => {
  const icon = icons.get(type) || defaultPin;
  if (!offset) return icon;

  // Shift the icon and popup together. A short line joins the tip to the real location.
  const [x, y] = icon.options.iconAnchor;
  const width = Math.abs(offset);
  const line = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="3">
    <rect width="100%" height="100%" fill="white"/>
    <path d="M0 1.5H${width}" stroke="#375b59"/>
  </svg>`;
  return new L.Icon({
    ...icon.options,
    iconAnchor: [x - offset, y],
    popupAnchor: [offset, icon.options.popupAnchor[1]],
    shadowUrl: 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(line),
    shadowSize: [width, 3],
    shadowAnchor: [Math.max(0, -offset), 2],
  });
};

// At full zoom even identical coordinates must have separate tap targets.
// Average left-to-right and right-to-left placements to keep each group centered.
export function pinOffsets(points) {
  const sorted = [...points].sort((a, b) => a.x - b.x);
  const offsets = new Map();
  const gap = 40;
  const height = 44;
  for (const direction of [1, -1]) {
    let nearby = [];
    for (const { id, x, y } of sorted) {
      const start = x * direction;
      nearby = nearby.filter((other) => other.x + gap > start);
      let placed = start;
      for (const other of nearby) {
        if (Math.abs(y - other.y) < height) placed = Math.max(placed, other.x + gap);
      }
      nearby.push({ x: placed, y });
      if (placed !== start) {
        offsets.set(id, (offsets.get(id) || 0) + direction * (placed - start) / 2);
      }
    }
    sorted.reverse();
  }
  // A one-sided pass may push a neighbor that has room after centering.
  for (const { id, x, y } of sorted) {
    if (!offsets.has(id)) continue;
    const blocked = sorted.some((other) =>
      other.id !== id && Math.abs(other.y - y) < height &&
      Math.abs(other.x + (offsets.get(other.id) || 0) - x) < gap
    );
    if (!blocked) offsets.delete(id);
  }
  return offsets;
}
