# WaterWitch

WaterWitch maps water stops in New York City. Search by name or address, filter by borough and water type, or add a stop with a precise pin. The Water type menu matches each pin color. Select a numbered cluster to see the stops inside it.

## Run locally

Use Node.js 22, Yarn Classic and Python 3.11 on macOS or Linux. From the repository root, run the setup once.

```sh
npm run setup
```

Setup creates one `.venv` and a private `.env` at the repository root. It preserves an existing `.env`. Set `LOCATIONIQ_API_KEY` in this file for address suggestions and reverse geocoding. Restart the dev server after editing it. Only Flask reads the file. Keep credentials out of React variables and source control.

```sh
npm run dev
```

Open [localhost:3000](http://localhost:3000). The launcher starts React and Flask, using the root `.venv` automatically. `npm start` does the same from the root. Stop both with Ctrl+C before starting another session.

Development uses `water_witch_back/instance/waterwitch-dev.sqlite3` even when the shell has a production database URL. Startup applies migrations and seeds an empty database from `fountain.csv`. Local additions persist across restarts. Allow browser location access to save. The same ten-minute cooldown applies in development.

## Check changes

- `npm test` runs the React and Flask tests. Backend tests use an in-memory database.
- `npm run build` creates the production frontend in `water_witch_front/build`.
- `npm run scan` checks the index for local configuration and embedded repositories, then runs Gitleaks on staged changes and Git history. Install the Gitleaks CLI first.

## Deploy

Use separate Vercel projects for the two directories in this repository.

| Project root | Configuration |
| --- | --- |
| `water_witch_back` | Set `DATABASE_URL` to the Neon runtime connection and `LOCATIONIQ_API_KEY` as a server-side secret. Set `FRONTEND_ORIGIN` for an additional browser origin. |
| `water_witch_front` | Set `REACT_APP_API_URL` to the deployed backend origin. Build with `npm run build` and serve `build/`. |

[Apply backend migrations](water_witch_back/README.md) before deploying the API. Deploy the API before the corresponding frontend. Serve both over HTTPS. A Git push only updates deployments connected to this repository.

A private deployment needs access controls on both the site and API. Browser location checks limit submissions and do not authenticate contributors.
