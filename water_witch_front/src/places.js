import { API_BASE_URL } from './api';
import axios from 'axios';

export const boroughs = ['Manhattan', 'Brooklyn', 'Bronx', 'Queens', 'Staten Island'];

const counties = {
  'New York County': 'Manhattan',
  'Kings County': 'Brooklyn',
  'Bronx County': 'Bronx',
  'Queens County': 'Queens',
  'Richmond County': 'Staten Island',
  'The Bronx': 'Bronx',
};

function getBorough(address, label) {
  if (address.state && !['New York', 'NY'].includes(address.state)) return '';
  const parts = [
    address.borough, address.city_district, address.suburb,
    address.county, address.county + ' County',
    address.city, ...label.split(',').map((part) => part.trim()),
  ];
  for (const part of parts) {
    if (boroughs.includes(part)) return part;
    if (Object.hasOwn(counties, part)) return counties[part];
  }
  return '';
}

export function toPlace({ lat, lon, display_name: label, display_place, address = {} }) {
  const place = display_place || address.name || label.split(',')[0];
  const name = place === address.road || /^\d+[\w-]*$/.test(place) ? '' : place;
  // display_address can omit the street itself on house-number matches.
  const street = address.road && name && label.startsWith(name + ',')
    ? label.slice(name.length + 1).trim()
    : label;
  return {
    label,
    name,
    address: street.replace(/^(\d+[\w-]*),\s+/, '$1 '),
    borough: getBorough(address, label),
    latitude: Number(lat),
    longitude: Number(lon),
  };
}

const abbreviations = {
  east: 'e', west: 'w', north: 'n', south: 's', street: 'st', avenue: 'ave',
  road: 'rd', boulevard: 'blvd', parkway: 'pkwy', drive: 'dr', place: 'pl',
};

function streetLine(text) {
  return text.split(',')[0].toLowerCase().replace(/\./g, '').trim()
    .split(/\s+/).map((word) => abbreviations[word] || word).join(' ');
}

export function resolveTypedAddress(query, matches) {
  const street = streetLine(query);
  const exact = matches.filter(({ address }) => address && streetLine(address) === street);
  // Several businesses can share one address. Don't guess between boroughs.
  if (exact.length && exact.every((place) => place.borough === exact[0].borough)) {
    return exact[0];
  }
  const named = matches.filter(({ name }) => name?.toLowerCase() === query.toLowerCase());
  if (named.length === 1) return named[0];
  return matches.length === 1 ? matches[0] : null;
}

export function markerTitle({ name, address }) {
  if (!name) return address || '';
  if (address && streetLine(address) === streetLine(name)) return address;
  return [name, address].filter(Boolean).join(', ');
}

export async function findPlaces(query, signal) {
  const { data } = await axios.get(API_BASE_URL + '/places/autocomplete', {
    params: { q: query },
    timeout: 8000,
    signal,
  });
  return data.map(toPlace).filter(({ latitude, longitude }) =>
    Number.isFinite(latitude) && Number.isFinite(longitude)
  );
}

export async function reversePlace({ latitude, longitude }, signal) {
  const { data } = await axios.get(API_BASE_URL + '/places/reverse', {
    params: { lat: latitude, lon: longitude },
    timeout: 8000,
    signal,
  });
  return toPlace(data);
}

export function matchingStops(fountains = [], query) {
  const search = query.toLowerCase();
  return fountains
    .filter(({ name, address }) =>
      name.toLowerCase().includes(search) || address?.toLowerCase().includes(search)
    )
    .slice(0, 3)
    .map(({ name, address, borough, latitude, longitude }) => ({
      label: markerTitle({ name, address: address || borough }),
      name, address, borough, latitude, longitude,
    }));
}
