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

The Vercel project `waterwitch` builds from the repository root on `main`. Keep the framework preset at Other and let [vercel.json](vercel.json) install the frontend with its Yarn lockfile and publish only `water_witch_front/build`. The Python 3.12 function in [api/index.py](api/index.py) handles `/fountains`, `/places/autocomplete` and `/places/reverse` on the same domain.

1. Use **Vercel Authentication → Standard Protection**. Visitors can open the production map and its API without a Vercel account. Preview deployments stay protected. The hosted map omits contact fields and submitter coordinates from responses.
2. Set `DATABASE_URL` (pooled Neon connection with TLS) and `LOCATIONIQ_API_KEY` as Production secrets. Leave `REACT_APP_API_URL` unset. Use separate test credentials if preview deployments need an API.
3. [Apply pending migrations](water_witch_back/README.md) using the direct Neon connection before releasing a schema change. The build never migrates or seeds the database.
4. Run `npm test`, `npm run build` and `npm run scan` before pushing. After deployment, open **WaterWitch App** on the [portfolio](https://jaimemitchell.github.io/JAIMEMITCHELL-MIT-PORTFOLIO/) in a signed-out browser. Verify that [WaterWitch](https://waterwitch.vercel.app) opens directly and the map, filters and location suggestions load.
