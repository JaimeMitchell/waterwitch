import unittest
from datetime import datetime, timedelta
from unittest.mock import patch

from app import create_app, db
from app.models.submission_cooldown import SubmissionCooldown


class SubmissionTests(unittest.TestCase):
    def setUp(self):
        app = create_app({"SQLALCHEMY_DATABASE_URI": "sqlite://"})
        context = app.app_context()
        context.push()
        self.addCleanup(context.pop)
        db.create_all()
        self.client = app.test_client()
        self.payload = {
            "name": "Garden refill",
            "address": "350 5th Avenue",
            "type": "Public Fill Station",
            "details": "Lobby",
            "borough": "Manhattan",
            "latitude": 40.7484,
            "longitude": -73.9857,
            "submitterLocation": {"latitude": 40.73, "longitude": -73.99},
        }

    def post(self, **changes):
        return self.client.post("/fountains", json={**self.payload, **changes})

    def test_requires_stop_and_device_positions_and_real_text(self):
        for value in (None, {}, {"latitude": 40, "longitude": 181},
                      {"latitude": False, "longitude": -73},
                      {"latitude": "40", "longitude": -73}):
            self.assertEqual(self.post(submitterLocation=value).status_code, 400)
        for key in ("type", "details", "submitterLocation"):
            data = self.payload.copy()
            del data[key]
            self.assertEqual(self.client.post("/fountains", json=data).status_code, 400)
            self.assertEqual(self.post(**{key: "  "}).status_code, 400)
        self.assertEqual(self.post(name=" ", address=None).status_code, 400)
        self.assertEqual(self.post(name=None, address=" ").status_code, 400)
        self.assertEqual(self.post(name={}).status_code, 400)
        self.assertEqual(self.post(address=12).status_code, 400)
        self.assertEqual(self.post(latitude=91).status_code, 400)
        self.assertEqual(self.post(longitude=None).status_code, 400)
        self.assertEqual(SubmissionCooldown.query.count(), 0)
        self.assertEqual(self.client.get("/fountains").get_json(), [])

    def test_name_only_keeps_the_type_and_borough(self):
        del self.payload["address"]
        result = self.post(type="Private Hose Bibb")
        self.assertEqual(result.status_code, 201)
        saved = result.get_json()
        self.assertEqual(saved["name"], self.payload["name"])
        self.assertEqual(saved["address"], "")
        filters = {"type": "Private Hose Bibb", "borough": "Manhattan"}
        self.assertEqual(self.client.get("/fountains", query_string=filters).get_json(), [saved])

    def test_address_only_supplies_the_marker_title(self):
        del self.payload["name"]
        result = self.post()
        self.assertEqual(result.status_code, 201)
        self.assertEqual(result.get_json()["name"], self.payload["address"])
        self.assertEqual(result.get_json()["address"], self.payload["address"])

    def test_save_filters_and_private_device_position(self):
        response = self.post(phone="555", email="test@example.com")
        self.assertEqual(response.status_code, 201)
        saved = response.get_json()
        self.assertNotIn("submitterLocation", saved)
        self.assertEqual(saved["latitude"], self.payload["latitude"])
        self.assertEqual(saved["phone"], "555")
        self.assertEqual(saved["email"], "test@example.com")
        filters = {"borough": "Manhattan", "type": "Public Fill Station"}
        self.assertEqual(self.client.get("/fountains", query_string=filters).get_json(), [saved])
        self.assertEqual(self.client.get("/fountains?borough=Queens").get_json(), [])
        self.assertEqual(self.client.get("/fountains?type=Bottle").get_json(), [])
        self.assertNotIn("submitterLocation", self.client.get("/fountains/1").get_json()["fountain"])

    def test_borough_and_contact_are_optional(self):
        del self.payload["borough"]
        response = self.post()
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.get_json()["borough"], "")

    def test_radius_follows_device_not_water_pin(self):
        self.assertEqual(self.post().status_code, 201)
        # At this latitude, 0.019 degrees longitude is just under one mile.
        nearby = {"latitude": 40.73, "longitude": -73.971}
        blocked = self.post(latitude=40.50, longitude=-74.20, submitterLocation=nearby)
        self.assertEqual((blocked.status_code, blocked.data), (204, b""))
        outside = {"latitude": 40.73, "longitude": -73.9708}
        self.assertEqual(self.post(submitterLocation=outside).status_code, 201)
        self.assertEqual(len(self.client.get("/fountains").get_json()), 2)

    @patch("app.models.submission_cooldown.datetime")
    def test_expires_after_ten_minutes_without_extending_on_retry(self, clock):
        start = datetime(2026, 12, 27, 20)
        clock.utcnow.return_value = start
        self.assertEqual(self.post().status_code, 201)
        clock.utcnow.return_value = start + timedelta(minutes=9, seconds=59)
        self.assertEqual(self.post().status_code, 204)
        clock.utcnow.return_value = start + timedelta(minutes=10)
        self.assertEqual(self.post().status_code, 201)
        self.assertEqual(SubmissionCooldown.query.count(), 1)
