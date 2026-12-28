# WaterWitch frontend

Follow the [root setup instructions](../README.md) to start the React map and Flask API together. This directory also supports `npm run dev` after setup. Running `npm start` here starts only the React development server.

The map uses Leaflet with OpenStreetMap tiles. Autocomplete searches saved water stops and calls the Flask API for LocationIQ suggestions. Set `LOCATIONIQ_API_KEY` in the monorepo's root `.env` for local development. React only needs `REACT_APP_API_URL` for a custom deployed API origin.

The Water type menu and map pins share the colors in [markerTypes.js](src/markerTypes.js). Numbers on the map count the stops in a cluster. The borough and type filters use the server's exact values, including “Bibb” for labels displayed as “Bib”.
