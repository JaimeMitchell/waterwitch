import { useCallback, useEffect, useRef, useState } from 'react';
import { findPlaces, matchingStops, resolveTypedAddress } from '../places';

const PlaceAutocomplete = ({
  id, value, placeholder, onChange, onSelect, onMatch, fountains, mapSearch = false,
}) => {
  const [search, setSearch] = useState(null);
  const [results, setResults] = useState([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const input = useRef(null);
  const listId = id + '-results';

  const select = useCallback((place) => {
    setSearch(null);
    setOpen(false);
    setResults([]);
    setMessage('');
    setBusy(false);
    onSelect(place, id);
  }, [id, onSelect]);

  const startSearch = (text, explicit = false) => {
    const query = text.trim();
    setResults([]);
    setActive(-1);
    setMessage('');
    setBusy(false);
    setOpen(true);
    setSearch(query && (explicit || query.length >= 3) ? { query, explicit } : null);
  };

  const current = search?.query === value.trim();
  useEffect(() => {
    if (!current) return;
    const { query, explicit } = search;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setBusy(true);
      const local = matchingStops(fountains, query);
      let places = [];
      let unavailable = false;
      try {
        places = await findPlaces(query, controller.signal);
      } catch (error) {
        unavailable = error.response?.status !== 404;
      }
      if (controller.signal.aborted) return;

      // A stop at a street address may have a hand-adjusted pin of its own.
      const matches = id === 'address' ? [...places, ...local] : [...local, ...places];
      setBusy(false);
      setResults(matches);
      if (explicit && matches.length === 1) {
        select(matches[0]);
      } else if (!matches.length) {
        setMessage(unavailable
          ? 'Search could not be completed. Please try again.'
          : 'No matching places found. Try a nearby address or landmark.');
      } else if (onMatch) {
        // Resolve a typed address without forcing a click or replacing the text.
        const match = resolveTypedAddress(query, matches);
        if (match) onMatch(match);
      }
    }, explicit ? 0 : 350);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [search, current, fountains, onMatch, select, id]);

  const expanded = current && open && results.length > 0;
  const handleKeyDown = (event) => {
    if (event.key === 'Escape') {
      setOpen(false);
    } else if (current && results.length && ['ArrowDown', 'ArrowUp'].includes(event.key)) {
      event.preventDefault();
      setOpen(true);
      const next = event.key === 'ArrowDown'
        ? (active + 1) % results.length
        : (active <= 0 ? results.length : active) - 1;
      setActive(next);
      document.getElementById(listId + '-' + next)?.scrollIntoView?.({ block: 'nearest' });
    } else if (event.key === 'Enter' && expanded && (active >= 0 || !mapSearch)) {
      event.preventDefault();
      select(results[active < 0 ? 0 : active]);
    }
  };

  const field = (
    <input
      ref={input}
      id={id}
      name={id}
      type={mapSearch ? 'search' : 'text'}
      role='combobox'
      aria-autocomplete='list'
      aria-expanded={expanded}
      aria-controls={expanded ? listId : undefined}
      aria-activedescendant={expanded && active >= 0 ? listId + '-' + active : undefined}
      autoComplete='off'
      value={value}
      onChange={(event) => {
        startSearch(event.target.value);
        onChange(event);
      }}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
      onKeyDown={handleKeyDown}
      placeholder={placeholder}
      pattern='.*\S.*'
      required
    />
  );

  return (
    <div className='place-lookup'>
      {mapSearch ? (
        <form className='map-search-form' onSubmit={(event) => {
          event.preventDefault();
          input.current.focus();
          if (!current || !results.length) startSearch(value, true);
          else if (results.length === 1) select(results[0]);
          else setOpen(true);
        }}>
          <label htmlFor={id}>Search an address or place</label>
          <div className='map-search-input-row'>
            {field}
            <button type='submit' disabled={busy}>
              {busy ? 'Searching...' : 'Search'}
            </button>
          </div>
        </form>
      ) : field}
      {current && open && message && <p className='map-search-message' role='status'>{message}</p>}
      {expanded && (
        <ul className='map-search-results' id={listId} role='listbox' aria-label='Search results'>
          {results.map((result, index) => (
            <li
              key={index}
              role='option'
              id={listId + '-' + index}
              aria-selected={index === active}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => select(result)}
            >
              <span>{result.label}</span>
              <small>{result.latitude}, {result.longitude}</small>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default PlaceAutocomplete;
