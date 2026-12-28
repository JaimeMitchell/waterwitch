from datetime import datetime, timedelta
from math import asin, cos, radians, sin, sqrt
from sqlalchemy import text

from app import db


COOLDOWN = timedelta(minutes=10)
EARTH_RADIUS_MILES = 3958.7613


def distance_miles(lat1, lon1, lat2, lon2):
    lat1, lat2 = radians(lat1), radians(lat2)
    haversine = (sin((lat2 - lat1) / 2) ** 2
                 + cos(lat1) * cos(lat2) * sin(radians(lon2 - lon1) / 2) ** 2)
    return 2 * EARTH_RADIUS_MILES * asin(sqrt(min(1, haversine)))


class SubmissionCooldown(db.Model):
    """Private location checks, deliberately unlinked from public water stops."""
    __tablename__ = "submission_cooldowns"

    id = db.Column(db.Integer, primary_key=True)
    latitude = db.Column(db.Float, nullable=False)
    longitude = db.Column(db.Float, nullable=False)
    expires_at = db.Column(db.DateTime, nullable=False)

    @classmethod
    def reserve(cls, latitude, longitude):
        # Serialize the check and insert across workers, even with an empty table.
        # The lock is released with the fountain transaction. SQLite serializes
        # writers at the DELETE below.
        if db.engine.dialect.name == "postgresql":
            db.session.execute(text("LOCK TABLE submission_cooldowns IN EXCLUSIVE MODE"))

        now = datetime.utcnow()
        cls.query.filter(cls.expires_at <= now).delete(synchronize_session=False)
        for lat, lon in db.session.query(cls.latitude, cls.longitude):
            if distance_miles(latitude, longitude, lat, lon) <= 1:
                return False

        db.session.add(cls(latitude=latitude, longitude=longitude,
                           expires_at=now + COOLDOWN))
        return True
