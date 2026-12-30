"""Run with: python -m unittest discover tests"""
import importlib.util
import json
import os
import pathlib
import unittest
from decimal import Decimal
from unittest import mock

os.environ.setdefault("AWS_DEFAULT_REGION", "eu-west-2")
PATH = pathlib.Path(__file__).parents[1] / "cdk/fitness_dashboard_aws/lambda/data_collector/handler.py"


class RidePeaks(unittest.TestCase):
    def setUp(self):
        with mock.patch("boto3.client"), mock.patch("boto3.resource"):
            spec = importlib.util.spec_from_file_location("collector", PATH)
            self.m = importlib.util.module_from_spec(spec)
            spec.loader.exec_module(self.m)

    def test_one_call_covers_every_ride_and_is_stored_by_ride(self):
        found = {"secs": [5, 60, 300, 1200], "curves": [{"id": "i1", "watts": [900, 450, 300, 250]}, {"id": "i2", "watts": [700, 400]}]}
        with mock.patch.object(self.m, "intervals_get", return_value=found) as get:
            self.assertEqual(self.m.sync_ride_peaks("k"), 2)
        get.assert_called_once()
        params = get.call_args.kwargs["params"]
        self.assertEqual((params["type"], params["secs"]), ("Ride", "5,60,300,1200"))
        item = self.m.dynamodb.Table.return_value.put_item.call_args.kwargs["Item"]
        self.assertTrue(item["curve_type_date"].startswith("ride-peaks#"))
        self.assertEqual(item["watts"]["i2"], [700, 400])

    def test_an_empty_answer_does_not_replace_the_last_good_set(self):
        with mock.patch.object(self.m, "intervals_get", return_value={"secs": [], "curves": []}):
            self.assertEqual(self.m.sync_ride_peaks("k"), 0)
        self.m.dynamodb.Table.return_value.put_item.assert_not_called()

    def dashboard(self, peaks):
        table = self.m.dynamodb.Table.return_value
        table.get_item.return_value = {"Item": {"date": "athlete_profile"}}
        # The real curves are there. Ride peaks may not be, before the first run.
        curves = iter([peaks, [{"list": []}], [{"list": []}], [{"list": []}]])
        table.query.side_effect = lambda **kw: {"Items": next(curves)} if kw.get("Limit") == 1 else {"Items": []}
        self.m.FRONTEND_BUCKET = "b"
        self.m.write_dashboard_json()
        return json.loads(self.m.s3_client.put_object.call_args.kwargs["Body"])

    def test_the_site_file_carries_them(self):
        out = self.dashboard([{"secs": [Decimal(5)], "watts": {"i1": [Decimal(900)]}, "athlete_id": "x"}])
        self.assertEqual(out["ride_peaks"], {"secs": [5], "watts": {"i1": [900]}})

    def test_the_site_file_is_still_written_without_them(self):
        out = self.dashboard([])
        self.assertIsNone(out["ride_peaks"])
        self.assertIn("activities", out)


if __name__ == "__main__":
    unittest.main()
