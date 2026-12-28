# WaterWitch API

See the [root README](../README.md) for setup, development and tests. The root launcher starts `dev.py` on port 5000 using the local SQLite database.

## Neon migrations

Run the following from `water_witch_back` with the intended direct Neon connection set in the shell's `DATABASE_URL`. Test schema changes on a branch before production. The runtime can use a pooled URL.

```sh
../.venv/bin/python - <<'PY'
from app import create_app
from flask_migrate import upgrade

with create_app().app_context():
    upgrade()
PY
```

Revision `43dd2c79b540` follows `83b95b858619` and adds the separate cooldown table. Existing fountains keep their IDs.

## Locations

`GET /fountains` accepts optional `type`, `borough` and `address` filters. `POST /fountains` requires a name or street address, type, details, numeric marker coordinates and a separate `submitterLocation` with numeric `latitude` and `longitude`. An address alone also supplies the marker title. The app infers the borough when possible. Borough and contact details are optional.

A successful save returns HTTP 201. A submission within one mile of a successful contributor during the following ten minutes returns an empty HTTP 204. The API excludes device coordinates from fountain responses and removes expired cooldowns on the next valid submission. The browser stores only the cooldown expiry to cover travel beyond the radius.

`GET /places/autocomplete` takes a query in `q`. `GET /places/reverse` takes `lat` and `lon`. These routes require the server-side `LOCATIONIQ_API_KEY`. The browser sends search text and selected marker positions for lookups. The submission permission check uses the separate device position.
