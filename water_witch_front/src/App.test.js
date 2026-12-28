import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import axios from 'axios';
import App from './App';
import { markerFor } from './components/MarkerKey';
import { markerColors } from './markerTypes';
import { resolveTypedAddress, toPlace } from './places';

jest.mock('axios', () => ({ get: jest.fn(), post: jest.fn() }));
jest.mock('react-leaflet-cluster', () => ({ children }) => children);
jest.mock('./components/LocationMarker', () => ({
  __esModule: true,
  default: () => null,
  LocateMeControl: () => null,
}));
const mockMap = { flyTo: jest.fn(), invalidateSize: jest.fn() };
let mockPinEvents;
jest.mock('react-leaflet', () => ({
  MapContainer: ({ children }) => children,
  TileLayer: () => null,
  GeoJSON: () => null,
  Marker: ({ children }) => children || null,
  Popup: ({ children }) => children,
  useMap: () => mockMap,
  useMapEvents: (events) => {
    mockPinEvents = events;
    return mockMap;
  },
}));

const place = {
  display_place: 'Grand Central Terminal',
  display_name: 'Grand Central Terminal, 89, East 42nd Street, Manhattan, New York, NY',
  address: { road: 'East 42nd Street', county: 'New York County' },
  lat: '40.7527',
  lon: '-73.9772',
};
const device = { latitude: 40.7128, longitude: -74.006 };
const click = (text) => fireEvent.click(screen.getByText(text));
const change = (field, value) => fireEvent.change(screen.getByLabelText(field), { target: { value } });

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
  HTMLDialogElement.prototype.showModal = jest.fn();
  HTMLDialogElement.prototype.close = jest.fn();
  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    value: { getCurrentPosition: jest.fn((ok) => ok({ coords: device })) },
  });
  axios.get.mockImplementation(async (url) => {
    if (url.includes('autocomplete')) return { data: [place] };
    if (url.includes('reverse')) return { data: place };
    return { data: [] };
  });
  axios.post.mockResolvedValue({ status: 201, data: { id: 7 } });
});

test('map suggests places while typing and flies to the keyboard selection', async () => {
  render(<App />);
  fireEvent.click(screen.getByRole('button', { name: 'Search' }));
  const search = screen.getByLabelText('Search an address or place');
  fireEvent.change(search, { target: { value: 'Grand Central' } });
  expect(await screen.findByRole('option', { name: /Grand Central/ })).toBeVisible();
  fireEvent.keyDown(search, { key: 'ArrowDown' });
  fireEvent.keyDown(search, { key: 'Enter' });
  expect(mockMap.flyTo).toHaveBeenCalledWith([40.7527, -73.9772], 16, expect.any(Object));
  expect(search).toHaveValue(place.display_name);
});

test('map search also finds saved stops by address when the geocoder is offline', async () => {
  axios.get.mockResolvedValueOnce({ data: [{
    id: 1, name: 'Lobby tap', address: '123 Main Street', latitude: 40, longitude: -74,
  }] }).mockRejectedValueOnce(new Error('offline'));
  render(<App />);
  fireEvent.click(screen.getByRole('button', { name: 'Search' }));
  change('Search an address or place', '123 Main');
  fireEvent.click(await screen.findByRole('option', { name: /Lobby tap/ }));
  expect(mockMap.flyTo).toHaveBeenCalledWith([40, -74], 16, expect.any(Object));
});

test('typing an address fills coordinates and borough without changing a custom name', async () => {
  // A saved pin by a side entrance should not replace the geocoded street address.
  axios.get.mockResolvedValueOnce({ data: [{
    id: 2, name: 'Entrance', address: '89 E 42nd St, New York, NY',
    latitude: 40.7524, longitude: -73.9771, borough: 'Manhattan',
  }] });
  render(<App />);
  click('Add a location');
  expect(screen.queryByText('About 2 min')).not.toBeInTheDocument();
  expect(screen.getByLabelText(/Location name/)).toBeRequired();
  expect(screen.getByLabelText(/Street address/)).toBeRequired();
  expect(screen.getByLabelText(/Borough/)).not.toBeRequired();
  change(/Location name/, 'Side entrance');
  change(/Street address/, '89 E 42nd St, New York, NY');
  await waitFor(() => expect(screen.getByLabelText('Latitude')).toHaveValue(40.7527));
  expect(screen.getByLabelText('Longitude')).toHaveValue(-73.9772);
  expect(screen.getByLabelText(/Borough/)).toHaveValue('Manhattan');
  expect(screen.getByLabelText(/Location name/)).toHaveValue('Side entrance');
  change(/Street address/, '');
  expect(screen.getByLabelText('Latitude')).toHaveValue(null);
  expect(screen.getByLabelText(/Borough/)).toHaveValue('');
});

test('name suggestions, precise pin and submission preserve the form and active filters', async () => {
  render(<App />);
  click('Filters');
  change('Borough', 'Queens');
  click('Add a location');
  change(/Location name/, 'Grand Central');
  fireEvent.click(await screen.findByRole('option', { name: /Grand Central/ }));
  expect(screen.getByLabelText(/Street address/)).toHaveValue('89 East 42nd Street, Manhattan, New York, NY');
  change(/Helpful details/, 'By the stairs');
  click('Bottle');
  click('Drop a precise pin');
  act(() => mockPinEvents.click({ latlng: { wrap: () => ({ lat: 40.7524, lng: -73.9771 }) } }));
  click('Continue');
  expect(screen.getByLabelText('Latitude')).toHaveValue(40.7524);
  expect(screen.getByLabelText(/Helpful details/)).toHaveValue('By the stairs');
  click(/Add to the map/);
  expect(await screen.findByText(/has been added/)).toBeVisible();
  expect(axios.post).toHaveBeenCalledWith(expect.stringMatching(/\/fountains$/), expect.objectContaining({
    name: 'Grand Central Terminal', latitude: 40.7524, longitude: -73.9771,
    type: 'Bottle', borough: 'Manhattan', details: 'By the stairs', submitterLocation: device,
  }));
  expect(axios.get).toHaveBeenLastCalledWith(expect.stringContaining('borough=Queens'));
  expect(screen.getByLabelText(/Location name/)).toHaveValue('');
  fireEvent.submit(screen.getByLabelText(/Location name/).form);
  expect(navigator.geolocation.getCurrentPosition).toHaveBeenCalledTimes(1);
  expect(axios.post).toHaveBeenCalledTimes(1);
});

test('denied permission prevents saving and a server cooldown is silent', async () => {
  navigator.geolocation.getCurrentPosition.mockImplementationOnce((ok, deny) => deny());
  axios.post.mockResolvedValueOnce({ status: 204, data: '' });
  render(<App />);
  click('Add a location');
  change(/Location name/, 'Water tap');
  change(/Street address/, '1 Main Street');
  change('Latitude', '40.7');
  change('Longitude', '-74');
  click('Bottle');
  change(/Helpful details/, 'Under the tree');
  click(/Add to the map/);
  expect(await screen.findByRole('alert')).toHaveTextContent(/location access/);
  expect(axios.post).not.toHaveBeenCalled();
  click(/Add to the map/);
  await waitFor(() => expect(axios.post).toHaveBeenCalledTimes(1));
  expect(screen.getByLabelText(/Location name/)).toHaveValue('Water tap');
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(screen.queryByText(/has been added/)).not.toBeInTheDocument();
});

test('matches abbreviated street names and only assigns an unambiguous borough', () => {
  const result = toPlace(place);
  const second = { ...result, name: 'Another business' };
  const query = '89 E. 42nd St, New York, NY';
  expect(resolveTypedAddress(query, [result, second])).toBe(result);
  expect(resolveTypedAddress(query, [result, { ...second, borough: 'Brooklyn' }])).toBeNull();
  for (const [county, borough] of [
    ['New York County', 'Manhattan'], ['Kings County', 'Brooklyn'], ['The Bronx', 'Bronx'],
    ['Queens County', 'Queens'], ['Richmond County', 'Staten Island'],
  ]) {
    expect(toPlace({ ...place, address: { county } }).borough).toBe(borough);
  }
});

test('a pin placed before the address populates the form and keeps its exact coordinates', async () => {
  render(<App />);
  click('Add a location');
  click('Drop a precise pin');
  expect(screen.getByText('Continue')).toBeDisabled();
  act(() => mockPinEvents.click({ latlng: { wrap: () => ({ lat: 40.75255, lng: -73.97735 }) } }));
  click('Continue');
  await waitFor(() => expect(screen.getByLabelText(/Borough/)).toHaveValue('Manhattan'));
  expect(screen.getByLabelText(/Street address/)).toHaveValue('89 East 42nd Street, Manhattan, New York, NY');
  expect(screen.getByLabelText('Latitude')).toHaveValue(40.75255);
  expect(screen.getByLabelText('Longitude')).toHaveValue(-73.97735);
});

test('a late reverse lookup cannot overwrite a correction to the pin or borough', async () => {
  let finishLookup;
  axios.get.mockResolvedValueOnce({ data: [] }).mockImplementationOnce(() =>
    new Promise((resolve) => { finishLookup = resolve; })
  );
  render(<App />);
  click('Add a location');
  click('Use my location');
  await waitFor(() => expect(screen.getByLabelText('Latitude')).toHaveValue(device.latitude));
  change('Latitude', '40.66');
  change(/Borough/, 'Brooklyn');
  await act(async () => finishLookup({ data: place }));
  expect(screen.getByLabelText('Latitude')).toHaveValue(40.66);
  expect(screen.getByLabelText(/Street address/)).toHaveValue('');
  expect(screen.getByLabelText(/Borough/)).toHaveValue('Brooklyn');
});

test('the map key covers every marker type with distinct colors and numbers', async () => {
  render(<App />);
  const key = await screen.findByRole('list', { name: 'Water stop color key' });
  const entries = Array.from(key.querySelectorAll('span'));
  expect(entries.map((entry) => entry.textContent)).toEqual(['1', '2', '3', '4', '5', '6', '7', '8']);
  expect(new Set(entries.map((entry) => entry.style.backgroundColor)).size).toBe(8);
  for (const entry of entries) {
    const type = entry.nextSibling.textContent;
    const svg = decodeURIComponent(markerFor(type).options.iconUrl);
    expect(svg).toContain(markerColors[type]);
    expect(svg).toContain('>' + entry.textContent + '</text>');
  }
});
