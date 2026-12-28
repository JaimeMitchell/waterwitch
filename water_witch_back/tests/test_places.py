import os
import unittest
from unittest.mock import patch
from urllib.error import HTTPError

from app import create_app


@patch.dict(os.environ, {"LOCATIONIQ_API_KEY": "test-only"})
class PlaceTests(unittest.TestCase):
    def setUp(self):
        self.client = create_app({"SQLALCHEMY_DATABASE_URI": "sqlite://"}).test_client()

    @patch("app.places.urlopen")
    def test_only_expected_query_parameters_are_forwarded(self, fetch):
        fetch.return_value.__enter__.return_value.read.return_value = b'[{"lat":"40"}]'
        response = self.client.get("/places/autocomplete?q=park&key=ignored")
        self.assertEqual(response.get_json(), [{"lat": "40"}])
        url = fetch.call_args.args[0]
        self.assertIn("key=test-only", url)
        self.assertNotIn("ignored", url)
        self.assertNotIn(b"test-only", response.data)

    @patch("app.places.urlopen")
    def test_invalid_input_and_unknown_browser_origins(self, fetch):
        self.assertEqual(self.client.get("/places/reverse?lat=91&lon=0").status_code, 400)
        self.assertEqual(self.client.get("/places/autocomplete?q=").status_code, 400)
        result = self.client.get("/places/autocomplete?q=park",
                                 headers={"Origin": "https://example.org"})
        self.assertEqual(result.status_code, 403)
        fetch.assert_not_called()

    @patch("app.places.urlopen")
    def test_provider_errors_do_not_disclose_key(self, fetch):
        fetch.side_effect = HTTPError("url?key=test-only", 401, "denied", {}, None)
        result = self.client.get("/places/reverse?lat=40&lon=-74")
        self.assertEqual(result.status_code, 502)
        self.assertNotIn(b"test-only", result.data)
