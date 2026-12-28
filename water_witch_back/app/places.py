"""Server-side LocationIQ requests. Only expose the two lookups used by the map."""
import json
import os
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import urlopen

from flask import Blueprint, jsonify, request

places = Blueprint("places", __name__, url_prefix="/places")


@places.before_request
def check_origin():
    allowed = {"https://water-witch.vercel.app", "http://localhost:3000",
               "http://127.0.0.1:3000", os.getenv("FRONTEND_ORIGIN")}
    origin = request.headers.get("Origin")
    if origin and origin != f"https://{request.host}" and origin not in allowed:
        return {"details": "Origin not allowed"}, 403


def lookup(endpoint, **params):
    key = os.getenv("LOCATIONIQ_API_KEY")
    if not key:
        return {"details": "Location search is unavailable"}, 503
    url = endpoint + "?" + urlencode(dict(params, key=key, addressdetails=1))
    try:
        with urlopen(url, timeout=6) as response:
            return jsonify(json.load(response))
    except HTTPError as error:
        if error.code == 404:
            return {"details": "No matching places"}, 404
        if error.code == 429:
            return {"details": "Try again shortly"}, 429
    except (OSError, ValueError):
        pass
    # Provider errors may include the authenticated URL.
    return {"details": "Location search is unavailable"}, 502


@places.route("/autocomplete")
def autocomplete():
    query = request.args.get("q", "").strip()
    if not 1 <= len(query) <= 200:
        return {"details": "Invalid search text"}, 400
    return lookup("https://api.locationiq.com/v1/autocomplete", q=query,
                  countrycodes="us", viewbox="-74.26,40.49,-73.69,40.92",
                  limit=5, dedupe=1)


@places.route("/reverse")
def reverse():
    lat = request.args.get("lat", type=float)
    lon = request.args.get("lon", type=float)
    if lat is None or lon is None or not (-90 <= lat <= 90 and -180 <= lon <= 180):
        return {"details": "Invalid position"}, 400
    return lookup("https://us1.locationiq.com/v1/reverse", lat=lat, lon=lon, format="json")
