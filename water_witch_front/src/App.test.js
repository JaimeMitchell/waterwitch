import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import axios from 'axios';
import App from './App';
import { markerColors, markerFor, pinOffsets } from './markerTypes';
import { markerTitle, resolveTypedAddress, toPlace } from './places';

jest.mock('axios', () => ({ get: jest.fn(), post: jest.fn() }));
jest.mock('react-leaflet-cluster', () => ({ children }) => children);
jest.mock('./components/LocationMarker', () => ({
  __esModule: true,
  default: () => null,
  LocateMeControl: () => null,
}));
const mockMap = { flyTo: jest.fn(), invalidateSize: jest.fn(), getZoom: () => 11 };
const mockMapView = jest.fn();
let mockPinEvents;
jest.mock('react-leaflet', () => ({
  MapContainer: ({ center, zoom, children }) => {
    mockMapView(center, zoom);
    return children;
  },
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
const locationField = () => screen.getByLabelText(/Location Name or Street Address/);
const chooseType = (label) => {
  fireEvent.click(screen.getByRole('combobox', { name: 'What kind of water stop?' }));
  fireEvent.click(screen.getByRole('option', { name: label }));
};
const chooseBorough = (label) => {
  fireEvent.click(screen.getByRole('combobox', { name: 'Borough' }));
  fireEvent.click(screen.getByRole('option', { name: label }));
};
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
  axios.post.mockImplementation(async (url, { submitterLocation, ...stop }) => ({
    status: 201, data: { id: 7, ...stop },
  }));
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

test('one field resolves an address, clears stale coordinates and saves the inferred borough', async () => {
  // A saved pin by a side entrance should not replace the geocoded street address.
  axios.get.mockResolvedValueOnce({ data: [{
    id: 2, name: 'Entrance', address: '89 E 42nd St, New York, NY',
    latitude: 40.7524, longitude: -73.9771, borough: 'Manhattan',
  }] });
  render(<App />);
  click('Add Location');
  expect(locationField()).toBeRequired();
  expect(screen.queryByLabelText(/Borough/)).not.toBeInTheDocument();
  expect(screen.queryByRole('radio')).not.toBeInTheDocument();
  change(/Location Name/, '89 E 42nd St, New York, NY');
  await waitFor(() => expect(screen.getByLabelText('Latitude')).toHaveValue(40.7527));
  expect(screen.getByLabelText('Longitude')).toHaveValue(-73.9772);
  change(/Location Name/, '');
  expect(screen.getByLabelText('Latitude')).toHaveValue(null);
  expect(screen.getByLabelText('Longitude')).toHaveValue(null);
  const address = '89 East 42nd Street, Manhattan, New York, NY';
  axios.get.mockResolvedValueOnce({ data: [{ ...place, display_place: '89', display_name: address }] });
  change(/Location Name/, '89 East 42nd Street');
  fireEvent.click(await screen.findByRole('option', { name: /89 East/ }));
  expect(locationField()).toHaveValue(address);
  chooseType('Public Hose Bib');
  change(/Helpful details/, 'By the door');
  click(/Add to the map/);
  expect(await screen.findByText(/has been added/)).toBeVisible();
  expect(axios.post).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({
    address, name: address, type: 'Public Hose Bibb', borough: 'Manhattan',
  }));
});

test('the form requires a specific water type and uses the map colors and order', async () => {
  render(<App />);
  click('Add Location');
  change(/Location Name/, 'Fountain at the steps');
  change('Latitude', '40.73');
  change('Longitude', '-73.98');
  change(/Helpful details/, 'At the top');
  click(/Add to the map/);
  expect(await screen.findByRole('alert')).toHaveTextContent('Choose a water type');
  expect(axios.post).not.toHaveBeenCalled();
  const field = screen.getByRole('combobox', { name: 'What kind of water stop?' });
  expect(field).toBeRequired();
  fireEvent.click(field);
  const options = screen.getAllByRole('option');
  expect(options.map((option) => option.textContent)).toEqual(
    Object.keys(markerColors).map((type) => type.replace('Bibb', 'Bib'))
  );
  options.forEach((option, index) => expect(option).toHaveStyle({ color: Object.values(markerColors)[index] }));
  fireEvent.keyDown(field, { key: 'Enter' });
  expect(field).toHaveTextContent('Bottle');
  axios.get.mockRejectedValueOnce(new Error('offline'));
  click(/Add to the map/);
  expect(await screen.findByText(/has been added/)).toBeVisible();
  expect(axios.post).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({
    name: 'Fountain at the steps', type: 'Bottle', latitude: 40.73, longitude: -73.98,
  }));
});

test('name suggestions, precise pin and submission preserve the form and active filters', async () => {
  render(<App />);
  click('Filters');
  chooseBorough('Queens');
  click('Add Location');
  change(/Location Name/, 'Grand Central');
  fireEvent.click(await screen.findByRole('option', { name: /Grand Central/ }));
  expect(locationField()).toHaveValue('Grand Central Terminal, 89 East 42nd Street, Manhattan, New York, NY');
  change(/Helpful details/, 'By the stairs');
  chooseType('Bottle');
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
  expect(screen.getByRole('button', { name: 'Map' })).toHaveAttribute('aria-pressed', 'true');
  expect(mockMapView).toHaveBeenLastCalledWith([40.7524, -73.9771], 19);
  expect(screen.getByText(/Name: Grand Central Terminal/)).toBeInTheDocument();
  chooseBorough('Brooklyn');
  await waitFor(() => expect(axios.get).toHaveBeenLastCalledWith(expect.stringContaining('borough=Brooklyn')));
  expect(screen.queryByText(/Name: Grand Central Terminal/)).not.toBeInTheDocument();
  click('Add Location');
  expect(locationField()).toHaveValue('');
  fireEvent.submit(locationField().form);
  expect(navigator.geolocation.getCurrentPosition).toHaveBeenCalledTimes(1);
  expect(axios.post).toHaveBeenCalledTimes(1);
});

test('saving replaces an earlier search with one pin at the coordinates returned by the server', async () => {
  render(<App />);
  fireEvent.click(screen.getByRole('button', { name: 'Search' }));
  change('Search an address or place', 'Grand Central');
  fireEvent.click(await screen.findByRole('option', { name: /Grand Central/ }));
  expect(mockMap.flyTo).toHaveBeenCalledTimes(1);
  click('Add Location');
  change(/Location Name/, 'Side tap');
  change('Latitude', '40.7');
  change('Longitude', '-74');
  chooseType('Bottle');
  change(/Helpful details/, 'Under the tree');

  const saved = { id: 10, name: 'Side tap', type: 'Bottle', latitude: 40.70001, longitude: -74.00001 };
  axios.post.mockResolvedValueOnce({ status: 201, data: saved });
  let finishRefresh;
  axios.get.mockResolvedValueOnce({ data: place })
    .mockImplementationOnce(() => new Promise((resolve) => { finishRefresh = resolve; }));
  click(/Add to the map/);
  expect(await screen.findByText(/has been added/)).toBeVisible();
  expect(mockMapView).toHaveBeenLastCalledWith([saved.latitude, saved.longitude], 19);
  expect(mockMap.flyTo).toHaveBeenCalledTimes(1);
  expect(screen.getByText(/Name: Side tap/)).toBeInTheDocument();
  await act(async () => finishRefresh({ data: [saved] }));
  expect(screen.getAllByText(/Name: Side tap/)).toHaveLength(1);
  click('Helpful tips');
  click('Map');
  expect(mockMapView).toHaveBeenLastCalledWith([40.7157, -73.8667], 11);
});

test('a failed submission leaves the draft on Add Location', async () => {
  axios.post.mockRejectedValueOnce(new Error('offline'));
  render(<App />);
  click('Add Location');
  change(/Location Name/, 'Water tap');
  change('Latitude', '40.7');
  change('Longitude', '-74');
  chooseType('Bottle');
  change(/Helpful details/, 'Under the tree');
  click(/Add to the map/);
  expect(await screen.findByRole('alert')).toHaveTextContent(/could not save/);
  expect(locationField()).toHaveValue('Water tap');
  expect(screen.queryByLabelText('Water stop map')).not.toBeInTheDocument();
});

test('denied permission prevents saving and a server cooldown is silent', async () => {
  navigator.geolocation.getCurrentPosition.mockImplementationOnce((ok, deny) => deny());
  axios.post.mockResolvedValueOnce({ status: 204, data: '' });
  render(<App />);
  click('Add Location');
  change(/Location Name/, 'Water tap');
  change('Latitude', '40.7');
  change('Longitude', '-74');
  chooseType('Bottle');
  change(/Helpful details/, 'Under the tree');
  click(/Add to the map/);
  expect(await screen.findByRole('alert')).toHaveTextContent(/location access/);
  expect(axios.post).not.toHaveBeenCalled();
  click(/Add to the map/);
  await waitFor(() => expect(axios.post).toHaveBeenCalledTimes(1));
  expect(locationField()).toHaveValue('Water tap');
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
  click('Add Location');
  click('Drop a precise pin');
  expect(screen.getByText('Continue')).toBeDisabled();
  act(() => mockPinEvents.click({ latlng: { wrap: () => ({ lat: 40.75255, lng: -73.97735 }) } }));
  click('Continue');
  await waitFor(() => expect(locationField()).toHaveValue('Grand Central Terminal, 89 East 42nd Street, Manhattan, New York, NY'));
  expect(screen.getByLabelText('Latitude')).toHaveValue(40.75255);
  expect(screen.getByLabelText('Longitude')).toHaveValue(-73.97735);
  axios.get.mockResolvedValueOnce({ data: {
    ...place, display_place: '10', display_name: '10 Broadway, Brooklyn, NY',
  } });
  click('Drop a precise pin');
  act(() => mockPinEvents.click({ latlng: { wrap: () => ({ lat: 40.71, lng: -73.96 }) } }));
  click('Continue');
  await waitFor(() => expect(locationField()).toHaveValue('10 Broadway, Brooklyn, NY'));
});

test('a late reverse lookup cannot overwrite a corrected pin and custom title', async () => {
  let finishLookup;
  axios.get.mockResolvedValueOnce({ data: [] }).mockImplementationOnce(() =>
    new Promise((resolve) => { finishLookup = resolve; })
  );
  render(<App />);
  click('Add Location');
  click('Use my location');
  await waitFor(() => expect(screen.getByLabelText('Latitude')).toHaveValue(device.latitude));
  change('Latitude', '40.66');
  change(/Location Name/, 'Side tap');
  await act(async () => finishLookup({ data: place }));
  expect(screen.getByLabelText('Latitude')).toHaveValue(40.66);
  expect(locationField()).toHaveValue('Side tap');
});

test('the Water type menu is the color key and only clusters have numbers', async () => {
  render(<App />);
  expect(screen.queryByLabelText('Water stop color key')).not.toBeInTheDocument();
  click('Filters');
  const filter = screen.getByRole('combobox', { name: 'Water type' });
  fireEvent.click(filter);
  const menu = await screen.findByRole('listbox', { name: 'Water type' });
  const [all, ...entries] = within(menu).getAllByRole('option');
  expect(all).toHaveTextContent('All types');
  expect(entries.map((entry) => entry.textContent)).toEqual([
    'Bottle', 'Park Drinking Fountain', 'Public Hose Bib', 'Public Fill Station',
    'Non-Profit Hose Bib', 'Non-Profit Fill Station', 'Private Hose Bib', 'Private Fill Station',
  ]);
  expect(new Set(entries.map((entry) => entry.style.color)).size).toBe(8);
  for (const entry of entries) {
    const type = entry.textContent.replace(/Bib$/, 'Bibb');
    const svg = decodeURIComponent(markerFor(type).options.iconUrl);
    expect(entry).toHaveStyle({ color: markerColors[type] });
    expect(svg).toContain(`fill="${markerColors[type]}"`);
    expect(svg).not.toContain('<text');
  }
});

test('the colored filter keeps API type names and the current borough when selecting and clearing', async () => {
  render(<App />);
  click('Filters');
  chooseBorough('Queens');
  const filter = screen.getByRole('combobox', { name: 'Water type' });
  fireEvent.click(filter);
  fireEvent.click(screen.getByRole('option', { name: 'Non-Profit Hose Bib' }));
  expect(filter).toHaveTextContent('Non-Profit Hose Bib');
  expect(filter).toHaveStyle({ color: markerColors['Non-Profit Hose Bibb'] });
  expect(filter).toHaveAttribute('aria-expanded', 'false');
  expect(axios.get).toHaveBeenLastCalledWith(expect.stringMatching(/\?type=Non-Profit Hose Bibb&borough=Queens$/));
  fireEvent.keyDown(filter, { key: 'ArrowDown' });
  fireEvent.keyDown(filter, { key: 'Escape' });
  expect(filter).toHaveTextContent('Non-Profit Hose Bib');
  fireEvent.keyDown(filter, { key: 'Home' });
  fireEvent.keyDown(filter, { key: 'Enter' });
  await waitFor(() => expect(axios.get).toHaveBeenLastCalledWith(expect.stringMatching(/fountains\?borough=Queens$/)));
  expect(filter).toHaveTextContent('All types');
});


test('Borough shares the Water type menu and supports keyboard selection and clearing', async () => {
  render(<App />);
  click('Filters');
  const borough = screen.getByRole('combobox', { name: 'Borough' });
  fireEvent.click(borough);
  const menu = await screen.findByRole('listbox', { name: 'Borough' });
  expect(menu.id).toBe(borough.getAttribute('aria-controls'));
  expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
    'All boroughs', 'Manhattan', 'Brooklyn', 'Bronx', 'Queens', 'Staten Island',
  ]);
  fireEvent.keyDown(borough, { key: 'End' });
  fireEvent.keyDown(borough, { key: 'Enter' });
  expect(borough).toHaveTextContent('Staten Island');
  expect(axios.get).toHaveBeenLastCalledWith(expect.stringMatching(/borough=Staten Island$/));
  chooseBorough('All boroughs');
  await waitFor(() => expect(axios.get).toHaveBeenLastCalledWith(expect.stringMatching(/fountains$/)));
});

test('full-zoom pin spacing handles identical coordinates and leaves distant stops alone', () => {
  const offsets = pinOffsets([
    { id: 1, x: 80, y: 50 }, { id: 2, x: 80, y: 50 },
    { id: 3, x: 80, y: 120 }, { id: 4, x: 150, y: 50 },
  ]);
  expect([...offsets.keys()].sort()).toEqual([1, 2]);
  expect(offsets.get(1)).toBe(-20);
  expect(offsets.get(2)).toBe(20);
  expect(markerFor('Bottle', offsets.get(1)).options.iconAnchor).toEqual([35, 41]);
  expect(markerFor('Bottle', offsets.get(2)).options.popupAnchor).toEqual([20, -34]);
  expect(markerFor('Bottle').options.iconAnchor).toEqual([15, 41]);
});

test('Add Location shows the new logo and Helpful tips shows the pin illustration', async () => {
  render(<App />);
  click('Add Location');
  const main = within(screen.getByRole('main'));
  expect(await main.findByAltText('')).toHaveAttribute('src', 'waterwitch.png');
  click('Helpful tips');
  expect(main.getByAltText('')).toHaveAttribute('src', 'waterwitch-pin.jpeg');
});

test('the example water key link opens in a separate tab', async () => {
  render(<App />);
  click('Helpful tips');
  const link = await screen.findByRole('link', { name: 'Example of a water key' });
  expect(link).toHaveAttribute('href', 'https://www.acehardware.com/departments/plumbing/plumbing-tools/specialty-tools/2108892?store=17309');
  expect(link).toHaveAttribute('target', '_blank');
  expect(link).toHaveAttribute('rel', 'noopener noreferrer');
});

test('cancelling a full-screen pin preserves the draft', async () => {
  render(<App />);
  click('Add Location');
  await screen.findByLabelText(/Location Name or Street Address/);
  change(/Location Name/, 'Side entrance');
  click('Drop a precise pin');
  expect(HTMLDialogElement.prototype.showModal).toHaveBeenCalled();
  act(() => mockPinEvents.click({ latlng: { wrap: () => ({ lat: 40.7, lng: -74 }) } }));
  click('Cancel');
  expect(locationField()).toHaveValue('Side entrance');
  expect(screen.getByLabelText('Latitude')).toHaveValue(null);
});

test('a marker title includes its available location information once', () => {
  expect(markerTitle({ name: 'Park tap' })).toBe('Park tap');
  expect(markerTitle({ address: '89 East 42nd Street' })).toBe('89 East 42nd Street');
  expect(markerTitle({ name: 'Park tap', address: '10 Broadway' })).toBe('Park tap, 10 Broadway');
  expect(markerTitle({ name: '10 Broadway', address: '10 Broadway' })).toBe('10 Broadway');
  expect(markerTitle({ name: 'Union Square', address: 'Union Square, NYC' })).toBe('Union Square, NYC');
});

test('an immediate save waits for the final pin borough while keeping its name and exact position', async () => {
  let resolveReverse;
  axios.get.mockResolvedValueOnce({ data: [] }).mockImplementationOnce(() =>
    new Promise((resolve) => { resolveReverse = resolve; })
  );
  render(<App />);
  click('Add Location');
  change(/Location Name/, 'Lobby tap');
  chooseType('Non-Profit Hose Bib');
  change(/Helpful details/, 'At reception');
  click('Drop a precise pin');
  act(() => mockPinEvents.click({ latlng: { wrap: () => ({ lat: 40.72, lng: -73.96 }) } }));
  click('Continue');
  click(/Add to the map/);
  await screen.findByText(/Adding your spot/);
  expect(axios.post).not.toHaveBeenCalled();
  await act(async () => resolveReverse({ data: { ...place, address: { county: 'Kings County' } } }));
  expect(axios.post).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({
    name: 'Lobby tap', borough: 'Brooklyn', type: 'Non-Profit Hose Bibb', latitude: 40.72, longitude: -73.96,
  }));
});
