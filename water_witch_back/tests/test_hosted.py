import unittest
from unittest.mock import patch

from app import create_app, db


class HostedApiTests(unittest.TestCase):
    origin = "https://waterwitch.vercel.app"

    def setUp(self):
        app = create_app({"SQLALCHEMY_DATABASE_URI": "sqlite://"}, same_origin=True)
        with app.app_context():
            db.create_all()
        self.client = app.test_client()

    def test_filters_are_private_and_cross_origin_submissions_are_blocked(self):
        result = self.client.get("/fountains?borough=Queens", base_url=self.origin)
        self.assertEqual(result.get_json(), [])
        self.assertTrue(result.cache_control.no_store)
        self.assertNotIn("Access-Control-Allow-Origin", result.headers)
        result = self.client.post("/fountains", json={}, base_url=self.origin,
                                  headers={"Origin": "https://example.org"})
        self.assertEqual(result.status_code, 403)
        result = self.client.post("/fountains", json={}, base_url=self.origin,
                                  headers={"Origin": self.origin})
        self.assertEqual(result.status_code, 400)

    @patch("app.places.lookup")
    def test_geocoding_works_on_the_hosted_origin(self, lookup):
        lookup.return_value = {"place": "park"}
        for path in ("/places/autocomplete?q=park", "/places/reverse?lat=40&lon=-74"):
            result = self.client.get(path, base_url=self.origin, headers={"Origin": self.origin})
            self.assertEqual(result.get_json(), {"place": "park"})

    @patch("app.routes.validate_model")
    def test_hosted_api_excludes_legacy_edit_and_delete(self, validate):
        for method in ("PUT", "DELETE"):
            result = self.client.open("/fountains/1", method=method, json={})
            self.assertEqual(result.status_code, 404)
        validate.assert_not_called()
