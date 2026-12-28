import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { MapContainer, Marker, TileLayer, useMapEvents } from 'react-leaflet';
import LocationMarker, { LocateMeControl } from './LocationMarker';

const Pin = ({ position, onMove }) => {
  const map = useMapEvents({
    click: ({ latlng }) => onMove(latlng.wrap()),
    keydown: ({ originalEvent }) => {
      if (originalEvent.key === 'Enter' && originalEvent.target === map.getContainer()) {
        onMove(map.getCenter().wrap());
      }
    },
  });

  useEffect(() => {
    // The dialog is hidden while Leaflet first measures the container.
    map.invalidateSize();
  }, [map]);

  return position && (
    <Marker
      draggable
      position={position}
      alt='Water stop pin'
      eventHandlers={{ dragend: ({ target }) => onMove(target.getLatLng().wrap()) }}
    />
  );
};

const PinPicker = ({ latitude, longitude, onContinue, onCancel }) => {
  const dialog = useRef(null);
  const [position, setPosition] = useState(() =>
    latitude !== '' && longitude !== '' && Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180
      ? { lat: Number(latitude), lng: Number(longitude) }
      : null
  );

  useLayoutEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);

  return (
    <dialog className='pin-picker' ref={dialog} onCancel={onCancel} aria-labelledby='pin-title' aria-describedby='pin-instructions'>
      <header>
        <h3 id='pin-title'>Drop a precise pin</h3>
        <p id='pin-instructions'>Tap the map or drag the pin to the water stop. Press Enter on the map to pin its center.</p>
      </header>
      <MapContainer center={position || [40.7157, -73.8667]} zoom={position ? 17 : 11}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url='https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'
        />
        <LocationMarker />
        <LocateMeControl />
        <Pin position={position} onMove={setPosition} />
      </MapContainer>
      <div className='pin-picker-actions'>
        <button className='water-location-button' type='button' onClick={onCancel}>
          Cancel
        </button>
        <button
          className='water-submit-button'
          type='button'
          disabled={!position}
          onClick={() => onContinue({ latitude: position.lat, longitude: position.lng })}
        >
          Continue
        </button>
      </div>
    </dialog>
  );
};

export default PinPicker;
