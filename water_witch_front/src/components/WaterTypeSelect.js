import { useLayoutEffect, useRef, useState } from 'react';
import { locationTypes, markerColors } from '../markerTypes';

const filterTypes = ['', ...locationTypes];
// Display "Bib" while preserving the stored "Bibb" in submissions and filters.
const labelFor = (type) => type.replace(/Bibb$/, 'Bib') || 'All types';

// Safari's native option menu can discard per-option text colors.
export default function WaterTypeSelect({ value, onChange, required = false }) {
  const types = required ? locationTypes : filterTypes;
  const label = required ? 'What kind of water stop?' : 'Water type';
  const [active, setActive] = useState(null);
  const open = active !== null;
  const selected = Math.max(0, types.indexOf(value));
  const list = useRef(null);

  useLayoutEffect(() => {
    if (!open) return;
    const menu = list.current;
    const { top, bottom } = menu.parentElement.getBoundingClientRect();
    const below = window.innerHeight - bottom;
    const above = below < menu.scrollHeight + 12 && top > below;
    menu.classList.toggle('opens-up', above);
    menu.style.maxHeight = Math.max(100, (above ? top : below) - 12) + 'px';
    menu.children[active].scrollIntoView?.({ block: 'nearest' });
  }, [active, open]);

  const choose = (index) => {
    onChange(types[index]);
    setActive(null);
  };

  const handleKeyDown = (event) => {
    const current = active ?? selected;
    switch (event.key) {
      case 'ArrowDown': setActive(!open && required && !value ? 0 : Math.min(current + 1, types.length - 1)); break;
      case 'ArrowUp': setActive(Math.max(current - 1, 0)); break;
      case 'Home': setActive(0); break;
      case 'End': setActive(types.length - 1); break;
      case 'Escape': setActive(null); break;
      case 'Enter':
      case ' ':
        if (open) choose(active);
        else setActive(selected);
        break;
      case 'Tab':
        if (open && !required) choose(active);
        return;
      default:
        if (event.ctrlKey || event.metaKey || event.altKey || event.key.length !== 1) return;
        for (let offset = 1; offset <= types.length; offset++) {
          const next = (current + offset) % types.length;
          if (labelFor(types[next]).toLowerCase().startsWith(event.key.toLowerCase())) {
            setActive(next);
            break;
          }
        }
    }
    event.preventDefault();
  };

  return (
    <div className='map-filter-field map-type-field'>
      <label htmlFor='water-type'>{label}{required && <span aria-hidden='true'>Required</span>}</label>
      <button
        id='water-type'
        type='button'
        role='combobox'
        aria-required={required}
        aria-expanded={open}
        aria-controls='water-type-options'
        aria-activedescendant={open ? 'water-type-' + active : undefined}
        style={{ color: markerColors[value] }}
        onClick={(event) => {
          event.currentTarget.focus();
          setActive(open ? null : selected);
        }}
        onBlur={() => setActive(null)}
        onKeyDown={handleKeyDown}
      >
        {required && !value ? 'Select water type' : labelFor(value)}
      </button>
      <ul id='water-type-options' role='listbox' aria-label={label} ref={list} hidden={!open}>
        {types.map((type, index) => (
          <li
            key={type}
            id={'water-type-' + index}
            role='option'
            aria-selected={type === value}
            className={active === index ? 'is-active' : ''}
            style={{ color: markerColors[type] }}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => choose(index)}
          >
            {labelFor(type)}
          </li>
        ))}
      </ul>
    </div>
  );
}
