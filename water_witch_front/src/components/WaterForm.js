import WaterTypeSelect from './WaterTypeSelect';
import waterWitchPin from '../waterwitch-theme/assets/waterwitch-pin.jpeg';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import PlaceAutocomplete from './PlaceAutocomplete';
import PinPicker from './PinPicker';
import { markerTitle, reversePlace } from '../places';
import { getCurrentPosition, isCoolingDown, startCooldown } from '../submission';
import PropTypes from 'prop-types';
import '../App.css';

const initialFormData = {
  latitude: '',
  longitude: '',
  location: '',
  address: '',
  name: '',
  details: '',
  borough: '',
  type: '',
  phone: '',
  email: '',
};

const WaterForm = ({ handleFormSubmit, fountains }) => {
  const [formData, setFormData] = useState(initialFormData);
  const [pickingPin, setPickingPin] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [locationMessage, setLocationMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const manualPin = useRef(false);
  const pendingPlace = useRef(null);
  const positionLookup = useRef(null);

  useEffect(() => () => positionLookup.current?.abort(), []);

  const clearMessages = () => {
    setErrorMessage('');
    setSuccessMessage('');
  };

  const handleChange = (event) => {
    const { name, value } = event.target;
    const coordinates = name === 'latitude' || name === 'longitude';
    const location = name === 'location';
    if (coordinates || (location && !manualPin.current)) {
      positionLookup.current?.abort();
      pendingPlace.current = null;
      setLocationMessage('');
    }
    if (coordinates) manualPin.current = true;
    const resetPin = location && !manualPin.current;
    const street = location && /^\d+[\w-]*\s+\S/.test(value.trim());
    setFormData((data) => ({
      ...data,
      ...(coordinates && { borough: '' }),
      ...(resetPin && { latitude: '', longitude: '', borough: '' }),
      ...(location && { name: street ? '' : value, address: street ? value : '' }),
      [name]: value,
    }));
    clearMessages();
  };

  const lookupPosition = useCallback((position) => {
    positionLookup.current?.abort();
    const controller = new AbortController();
    positionLookup.current = controller;
    pendingPlace.current = reversePlace(position, controller.signal)
      .then((place) => {
        if (controller.signal.aborted) return;
        setFormData((data) => ({
          ...data,
          // Only an explicit choice or typed text should survive moving the pin.
          name: data.location ? data.name : place.name || '',
          address: (data.location && data.address) || place.address || '',
          borough: place.borough,
        }));
        return place;
      })
      // A manual pin and a name are sufficient if reverse geocoding is offline.
      .catch(() => null);
  }, []);

  const resolveLocation = useCallback((place) => {
    // Suggestions arriving after a pin adjustment must not move the pin.
    if (manualPin.current) return;
    const { latitude, longitude, borough } = place;
    setFormData((data) => ({
      ...data, latitude, longitude, borough,
      address: place.address || data.address,
      name: place.name?.toLowerCase() === data.location.trim().toLowerCase()
        ? place.name : data.name,
    }));
    if (!borough) lookupPosition(place);
  }, [lookupPosition]);

  const setPin = (position) => {
    manualPin.current = true;
    setPickingPin(false);
    clearMessages();
    setLocationMessage('');
    setFormData((data) => ({
      ...data,
      ...(!data.location && { name: '', address: '' }),
      latitude: position.latitude.toFixed(6),
      longitude: position.longitude.toFixed(6),
      borough: '',
    }));
    lookupPosition(position);
  };

  const selectPlace = useCallback((place) => {
    positionLookup.current?.abort();
    pendingPlace.current = null;
    manualPin.current = false;
    clearMessages();
    setLocationMessage('');
    setFormData((data) => ({
      ...data,
      location: markerTitle(place),
      name: place.name || '',
      address: place.address || '',
      latitude: place.latitude,
      longitude: place.longitude,
      borough: place.borough,
    }));
    if (!place.borough) lookupPosition(place);
  }, [lookupPosition]);

  const handleUseMyLocation = async () => {
    positionLookup.current?.abort();
    const controller = new AbortController();
    positionLookup.current = controller;
    setLocationMessage('');
    setIsLocating(true);
    try {
      const position = await getCurrentPosition();
      if (!controller.signal.aborted) setPin(position);
    } catch {
      if (!controller.signal.aborted) {
        setLocationMessage('Allow location access to use your current position.');
      }
    } finally {
      setIsLocating(false);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSubmitting || isLocating || isCoolingDown()) return;
    if (!formData.type) {
      setErrorMessage('Choose a water type.');
      event.currentTarget.querySelector('#water-type').focus();
      return;
    }
    setIsSubmitting(true);
    setErrorMessage('');
    setSuccessMessage('');

    let submitterLocation;
    try {
      submitterLocation = await getCurrentPosition();
    } catch {
      setErrorMessage('Allow location access and try again to add a water stop.');
      setIsSubmitting(false);
      return;
    }

    try {
      // Wait for a pin lookup even if Continue was followed immediately by Save.
      if (!formData.borough && !pendingPlace.current) lookupPosition(formData);
      const place = await pendingPlace.current;
      const { location, ...fields } = formData;
      const address = fields.address.trim() || place?.address || '';
      const saved = await handleFormSubmit({
        ...fields,
        name: fields.name.trim() || address || location.trim(),
        address,
        borough: fields.borough || place?.borough || '',
        latitude: Number(formData.latitude),
        longitude: Number(formData.longitude),
        submitterLocation,
      });
      if (!saved) return;

      startCooldown();
      positionLookup.current?.abort();
      manualPin.current = false;
      pendingPlace.current = null;
      setFormData(initialFormData);
      setLocationMessage('');
      setSuccessMessage('Thank you — your water stop has been added to the map.');
    } catch {
      setErrorMessage(
        'We could not save this location just now. Please try again in a moment.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className='water-form-page'>
      <div className='water-form-card'>
        <header className='water-form-header'>
          <img className='water-form-emblem' src={waterWitchPin} alt='' />
          <h2>Add a water stop</h2>
        </header>

        <form className='water-form' onSubmit={handleSubmit}>
          <div className='water-field'>
            <label htmlFor='location'>Location Name or Street Address <span>Required</span></label>
            <PlaceAutocomplete
              id='location'
              fountains={fountains}
              onSelect={selectPlace}
              onMatch={resolveLocation}
              placeholder='e.g. Washington Square Park'
              value={formData.location || markerTitle(formData)}
              onChange={handleChange}
            />
          </div>

          <div className='water-coordinate-heading'>
            <button
              className='water-location-button'
              type='button'
              onClick={() => setPickingPin(true)}
              disabled={isLocating || isSubmitting}
            >
              <svg viewBox='0 0 20 20' aria-hidden='true'>
                <path d='M10 18S4 11.5 4 7.5a6 6 0 0 1 12 0C16 11.5 10 18 10 18Z' />
                <circle cx='10' cy='7.5' r='2' />
              </svg>
              Drop a precise pin
            </button>
            <button
              className='water-location-button'
              type='button'
              onClick={handleUseMyLocation}
              disabled={isLocating || isSubmitting}
            >
              <svg viewBox='0 0 20 20' aria-hidden='true'>
                <path d='M10 2v2m0 12v2M2 10h2m12 0h2' />
                <circle cx='10' cy='10' r='5.5' />
                <circle cx='10' cy='10' r='1.5' />
              </svg>
              {isLocating ? 'Finding you…' : 'Use my location'}
            </button>
          </div>

          {pickingPin && (
            <PinPicker
              latitude={formData.latitude}
              longitude={formData.longitude}
              onCancel={() => setPickingPin(false)}
              onContinue={setPin}
            />
          )}

          <div className='water-form-fields water-coordinate-fields'>
            <div className='water-field'>
              <label htmlFor='latitude'>Latitude</label>
              <input
                type='number'
                inputMode='decimal'
                step='any'
                min='-90'
                max='90'
                id='latitude'
                name='latitude'
                placeholder='40.7128'
                value={formData.latitude}
                onChange={handleChange}
                required
              />
            </div>
            <div className='water-field'>
              <label htmlFor='longitude'>Longitude</label>
              <input
                type='number'
                inputMode='decimal'
                step='any'
                min='-180'
                max='180'
                id='longitude'
                name='longitude'
                placeholder='-74.0060'
                value={formData.longitude}
                onChange={handleChange}
                required
              />
            </div>
          </div>
          {locationMessage && (
            <p className='water-form-hint' role='status'>{locationMessage}</p>
          )}

          <WaterTypeSelect
            required
            value={formData.type}
            onChange={(type) => {
              setFormData((data) => ({ ...data, type }));
              clearMessages();
            }}
          />

          <div className='water-field water-description'>
            <label htmlFor='details'>Helpful details <span>Required</span></label>
            <textarea
              id='details'
              name='details'
              rows='2'
              placeholder='Where is it? Is it easy to access?'
              value={formData.details}
              onChange={handleChange}
              required
            />
          </div>

          <details className='water-contact-details'>
            <summary>
              <span>
                <strong>Add a point of contact</strong>
                <small>Optional — share a phone number or email</small>
              </span>
              <span className='water-contact-toggle' aria-hidden='true'>+</span>
            </summary>
            <div className='water-form-fields water-contact-fields'>
              <div className='water-field'>
                <label htmlFor='phone'>Phone <span>Optional</span></label>
                <input
                  type='tel'
                  id='phone'
                  name='phone'
                  autoComplete='tel'
                  placeholder='(212) 555-0123'
                  value={formData.phone}
                  onChange={handleChange}
                />
              </div>
              <div className='water-field'>
                <label htmlFor='email'>Email <span>Optional</span></label>
                <input
                  type='email'
                  id='email'
                  name='email'
                  autoComplete='email'
                  placeholder='name@example.com'
                  value={formData.email}
                  onChange={handleChange}
                />
              </div>
            </div>
          </details>

          {errorMessage && (
            <p className='water-form-message is-error' role='alert'>{errorMessage}</p>
          )}
          {successMessage && (
            <p className='water-form-message is-success' role='status'>{successMessage}</p>
          )}

          <div className='water-form-footer'>
            <p>Thanks for helping keep NYC hydrated.</p>
            <button className='water-submit-button' type='submit' disabled={isSubmitting || isLocating}>
              {isSubmitting ? 'Adding your spot…' : 'Add to the map'}
              {!isSubmitting && <span aria-hidden='true'>→</span>}
            </button>
          </div>
        </form>
      </div>
    </section>
  );
};

WaterForm.propTypes = {
  handleFormSubmit: PropTypes.func.isRequired,
  fountains: PropTypes.array,
};

export default WaterForm;
