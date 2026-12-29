import React from 'react';
import waterWitchPin from '../waterwitch-theme/assets/waterwitch-pin.jpeg';

const Instructions = () => (
  <div className='instructions'>
    <ul>
      <li>
        Ask building staff for permission before using a private water source,
        and respect their answer and property rules.
      </li>
      <li>
        Explain that you need a small amount of water; offer to help with a
        simple task only if it is welcome.
      </li>
      <li>
        For public sources and schools, follow posted hours and staff
        directions, and stay out of restricted areas.
      </li>
      <li>
        Use a correctly sized water key only where you have permission. Never
        force a valve or use pliers.
      </li>
      <li>
        Add only locations you have verified provide safe, potable water, with
        accurate coordinates and helpful details.
      </li>
      <li>
        Use the map search or your current location to find coordinates, then
        check that the pin is in the right place.
      </li>
      <li>
        <a
          href='https://www.acehardware.com/departments/plumbing/plumbing-tools/specialty-tools/2108892?store=17309'
          target='_blank'
          rel='noopener noreferrer'
        >
          Example of a water key
        </a>
      </li>
    </ul>
    <img className='instructions-emblem' src={waterWitchPin} alt='' />
  </div>
);

export default Instructions;
