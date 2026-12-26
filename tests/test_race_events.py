"""Run with: python -m unittest discover tests"""
import importlib.util
import os
import pathlib
import unittest
from datetime import datetime, timezone
from unittest import mock

os.environ.setdefault("AWS_DEFAULT_REGION", "eu-west-2")
PATH = pathlib.Path(__file__).parents[1] / "cdk/fitness_dashboard_aws/lambda/data_collector/handler.py"


class RaceEvents(unittest.TestCase):
    def setUp(self):
        with mock.patch("boto3.client"), mock.patch("boto3.resource"):
            spec = importlib.util.spec_from_file_location("collector", PATH)
            self.m = importlib.util.module_from_spec(spec)
            spec.loader.exec_module(self.m)
        self.today = datetime(2030, 1, 1, tzinfo=timezone.utc)

    def test_merge_keeps_each_event_once_in_date_order(self):
        near = [{"id": 2, "start_date_local": "2030-01-05"}, {"id": 1, "start_date_local": "2030-01-02"}]
        races = [{"id": 3, "start_date_local": "2030-06-01"}, {"id": 2, "start_date_local": "2030-01-05"}]
        self.assertEqual([e["id"] for e in self.m.merge_events(near, races)], [1, 2, 3])

    def test_asks_for_a_year_and_keeps_only_races(self):
        found = [{"id": 1, "category": "RACE_A"}, {"id": 2, "category": "WORKOUT"}]
        with mock.patch.object(self.m, "intervals_get", return_value=found) as get:
            self.assertEqual([r["id"] for r in self.m.fetch_race_events("k", self.today)], [1])
        self.assertEqual(get.call_args.args[2]["newest"], "2031-01-01")

    def test_a_failed_race_fetch_does_not_stop_the_calendar(self):
        with mock.patch.object(self.m, "intervals_get", side_effect=OSError("down")):
            self.assertEqual(self.m.fetch_race_events("k", self.today), [])


if __name__ == "__main__":
    unittest.main()
