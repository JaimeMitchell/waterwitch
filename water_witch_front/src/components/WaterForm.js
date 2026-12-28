import { locationTypes } from '../markerTypes';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import PlaceAutocomplete from './PlaceAutocomplete';
import PinPicker from './PinPicker';
import { boroughs, reversePlace } from '../places';
import { getCurrentPosition, isCoolingDown, startCooldown } from '../submission';
import PropTypes from 'prop-types';
import '../App.css';

const initialFormData = {
  latitude: '',
  longitude: '',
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
  const positionLookup = useRef(null);

  useEffect(() => () => positionLookup.current?.abort(), []);

  const handleChange = (event) => {
    const { name, value } = event.target;
    const coordinates = name === 'latitude' || name === 'longitude';
    if (coordinates || name === 'address' || name === 'borough') {
      positionLookup.current?.abort();
      setLocationMessage('');
    }
    if (coordinates) manualPin.current = true;
    const reset = name === 'address' && !manualPin.current
      ? { latitude: '', longitude: '', borough: '' }
      : {};
    setFormData((data) => ({ ...data, ...reset, [name]: value }));
    setErrorMessage('');
    setSuccessMessage('');
  };

  const lookupPosition = useCallback(async (position) => {
    positionLookup.current?.abort();
    const controller = new AbortController();
    positionLookup.current = controller;
    try {
      const place = await reversePlace(position, controller.signal);
      if (controller.signal.aborted) return;
      setFormData((data) => ({
        ...data,
        address: data.address || place.address,
        borough: place.borough || data.borough,
      }));
    } catch {
      // Keep the precise coordinates and allow manual address entry.
    }
  }, []);

  const resolveAddress = useCallback((place) => {
    // A late typeahead response must never move a hand-placed pin.
    const { latitude, longitude, borough } = place;
    const keepPin = manualPin.current;
    setFormData((data) => ({
      ...data,
      ...(!keepPin && { latitude, longitude }),
      borough: data.borough || borough,
    }));
    if (!keepPin && !borough) lookupPosition(place);
  }, [lookupPosition]);

  const setPin = (position) => {
    manualPin.current = true;
    setPickingPin(false);
    setErrorMessage('');
    setSuccessMessage('');
    setLocationMessage('Your coordinates are ready to review.');
    setFormData((data) => ({
      ...data,
      latitude: position.latitude.toFixed(6),
      longitude: position.longitude.toFixed(6),
    }));
    lookupPosition(position);
  };

  const selectPlace = useCallback((place, field) => {
    positionLookup.current?.abort();
    manualPin.current = false;
    setErrorMessage('');
    setSuccessMessage('');
    setLocationMessage('');
    const name = place.name || place.address?.split(',')[0] || '';
    setFormData((data) => ({
      ...data,
      name: field === 'name' ? name : data.name || place.name,
      address: place.address || '',
      latitude: place.latitude,
      longitude: place.longitude,
      borough: place.borough,
    }));
    if (!place.address || !place.borough) lookupPosition(place);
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
      const saved = await handleFormSubmit({
        ...formData,
        name: formData.name.trim(),
        address: formData.address.trim(),
        latitude: Number(formData.latitude),
        longitude: Number(formData.longitude),
        submitterLocation,
      });
      if (!saved) return;

      startCooldown();
      positionLookup.current?.abort();
      manualPin.current = false;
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
          <div className='water-form-emblem' aria-hidden='true'>
            <svg viewBox='0 0 48 48' focusable='false'>
              <path d='M24 5C18 14 11 21 11 29a13 13 0 0 0 26 0c0-8-7-15-13-24Z' />
              <path d='M18 30a6 6 0 0 0 6 6' />
            </svg>
          </div>
          <div>
            <p className='water-form-eyebrow'>A little help goes a long way</p>
            <h2>Add a water stop</h2>
            <p className='water-form-intro'>
              Share a refill spot and help someone find a drink nearby.
            </p>
          </div>
        </header>

        <form className='water-form' onSubmit={handleSubmit}>
          <section className='water-form-section' aria-labelledby='location-heading'>
            <div className='water-form-section-heading'>
              <span className='water-form-step'>01</span>
              <div>
                <h3 id='location-heading'>Where is it?</h3>
                <p>Give this spot a name and a pin.</p>
              </div>
            </div>

            <div className='water-form-fields'>
              <div className='water-field water-field-wide'>
                <label htmlFor='name'>Location name <span>Required</span></label>
                <PlaceAutocomplete
                  id='name'
                  fountains={fountains}
                  onSelect={selectPlace}
                  placeholder='e.g. Washington Square Park fountain'
                  value={formData.name}
                  onChange={handleChange}
                />
              </div>

              <div className='water-field water-field-wide'>
                <label htmlFor='address'>Street address <span>Required</span></label>
                <PlaceAutocomplete
                  id='address'
                  fountains={fountains}
                  onSelect={selectPlace}
                  onMatch={resolveAddress}
                  placeholder='Street, cross streets, or a nearby landmark'
                  value={formData.address}
                  onChange={handleChange}
                />
              </div>
            </div>

            <div className='water-coordinate-heading'>
              <div>
                <h4>Map coordinates <span>Required</span></h4>
                <p>Choose an address above or set the pin yourself.</p>
              </div>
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
          </section>

          <section className='water-form-section' aria-labelledby='kind-heading'>
            <div className='water-form-section-heading'>
              <span className='water-form-step'>02</span>
              <div>
                <h3 id='kind-heading'>What kind of water stop?</h3>
                <p>Choose the closest match.</p>
              </div>
            </div>

            <fieldset className='water-type-fieldset'>
              <legend className='water-visually-hidden'>Water stop type</legend>
              <div className='water-type-options'>
                {locationTypes.map((type) => {
                  const typeId = type.toLowerCase().replace(/\s+/g, '-');
                  return (
                    <label
                      className={`water-type-option${formData.type === type ? ' is-selected' : ''}`}
                      htmlFor={`water-type-${typeId}`}
                      key={type}
                    >
                      <input
                        type='radio'
                        id={`water-type-${typeId}`}
                        name='type'
                        value={type}
                        checked={formData.type === type}
                        onChange={handleChange}
                        required
                      />
                      <span className='water-type-indicator' aria-hidden='true' />
                      <span>{type}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <div className='water-form-fields water-detail-fields'>
              <div className='water-field'>
                <label htmlFor='borough'>Borough <span>Optional</span></label>
                <select
                  id='borough'
                  name='borough'
                  value={formData.borough}
                  onChange={handleChange}
                >
                  <option value=''>Select a borough</option>
                  {boroughs.map((borough) => (
                    <option value={borough} key={borough}>{borough}</option>
                  ))}
                </select>
              </div>

              <div className='water-field water-field-wide'>
                <label htmlFor='details'>Helpful details <span>Required</span></label>
                <textarea
                  id='details'
                  name='details'
                  rows='3'
                  placeholder='Where in the park? Is it easy to access?'
                  value={formData.details}
                  onChange={handleChange}
                  required
                />
              </div>
            </div>
          </section>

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
