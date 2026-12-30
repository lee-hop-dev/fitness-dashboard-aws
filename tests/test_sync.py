"""Run with: python -m unittest discover tests"""
import hashlib
import hmac
import importlib.util
import json
import os
import pathlib
import sys
import unittest
from unittest import mock

from botocore.exceptions import ClientError

FOLDER = pathlib.Path(__file__).parents[1] / "cdk/fitness_dashboard_aws/lambda/unlock"
ENV = {"LOCK_TABLE": "t", "LOCK_NAME": "sync-lock", "PIN_PARAMETER": "/sync-pin", "KEY_PARAMETER": "/key",
       "COLLECTOR_FUNCTION": "collector", "AWS_DEFAULT_REGION": "eu-west-2"}


class Table:
    """Just enough DynamoDB to honour the two conditions the code uses."""

    def __init__(self):
        self.items = {}

    def get_item(self, Key, **_):
        item = self.items.get((Key["athlete_id"], Key["date"]))
        return {"Item": dict(item)} if item else {}

    def put_item(self, Item, ExpressionAttributeValues, **_):
        key = (Item["athlete_id"], Item["date"])
        old, v = self.items.get(key), ExpressionAttributeValues
        if old and ("ran" in old and old["ran"] > v[":before"] if ":before" in v else old["tries"] != v[":seen"]):
            raise ClientError({"Error": {"Code": "ConditionalCheckFailedException"}}, "PutItem")
        self.items[key] = Item

    def delete_item(self, Key):
        self.items.pop((Key["athlete_id"], Key["date"]), None)


def load(name, file):
    spec = importlib.util.spec_from_file_location(name, FOLDER / file)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


class Sync(unittest.TestCase):
    def setUp(self):
        for patcher in (mock.patch.dict(os.environ, ENV), mock.patch("boto3.client"), mock.patch("boto3.resource")):
            patcher.start()
            self.addCleanup(patcher.stop)
        self.lock = load("handler", "handler.py")
        with mock.patch.dict(sys.modules, {"handler": self.lock}):
            self.m = load("sync", "sync.py")
        self.table = self.lock.table = Table()
        self.params = {"/sync-pin": "482163", "/key": "secret"}
        self.lock.ssm = mock.Mock()
        self.lock.ssm.get_parameters = lambda Names, **_: {
            "Parameters": [{"Name": n, "Value": self.params[n]} for n in Names if n in self.params]}
        self.m.functions = mock.Mock()
        self.now = 1_800_000_000
        patcher = mock.patch.object(self.m.time, "time", lambda: self.now)
        patcher.start()
        self.addCleanup(patcher.stop)

    def cookie(self, expires=None, key="secret"):
        expires = str(expires or self.now + 60)
        return f"tos={expires}." + hmac.new(key.encode(), expires.encode(), hashlib.sha256).hexdigest()

    def send(self, pin, cookie="good", header="Cookie"):
        headers = {} if cookie is None else {header: self.cookie() if cookie == "good" else cookie}
        r = self.m.handler({"body": json.dumps({"pin": pin}), "headers": headers}, None)
        return r["statusCode"], json.loads(r["body"])["message"]

    @property
    def starts(self):
        return self.m.functions.invoke.call_count

    def test_right_pin_and_login_start_one_fixed_sync(self):
        self.assertEqual(self.send("482163")[0], 202)
        call = self.m.functions.invoke.call_args.kwargs
        self.assertEqual((call["FunctionName"], call["InvocationType"]), ("collector", "Event"))
        self.assertEqual(json.loads(call["Payload"]), {"source": "sync-page"})

    def test_right_pin_without_a_good_login_gets_nowhere(self):
        day = "tos=" + str(self.now + 60)
        for bad in (None, "", "tos=", "tos=.", day, day + ".", day + ".00", self.cookie(key="guess"),
                    self.cookie(expires=self.now - 1), "tos=9999999999999999.x", "tos=\u0664.x", "other=1"):
            self.assertEqual(self.send("482163", cookie=bad)[0], 401, bad)
        self.assertEqual(self.starts, 0)
        self.assertEqual(self.table.items, {}, "a stranger must not be able to use up the tries")

    def test_login_is_found_among_other_cookies_and_in_any_case(self):
        self.assertEqual(self.send("482163", cookie="a=b; " + self.cookie() + "; c=d", header="cookie")[0], 202)

    def test_wrong_pins_lock_it_and_then_the_right_one_waits_too(self):
        self.assertEqual([self.send("000000")[0] for _ in range(5)], [401] * 4 + [429])
        self.assertEqual(self.send("482163")[0], 429)
        self.assertEqual(self.starts, 0)
        self.now += 15 * 60
        self.assertEqual(self.send("482163")[0], 202)

    def test_tries_are_counted_apart_from_the_site_pin(self):
        self.send("000000")
        self.assertEqual(list(self.table.items), [("sync-lock", "attempts")])

    def test_one_sync_every_ten_minutes(self):
        self.assertEqual(self.send("482163")[0], 202)
        self.now += 60
        self.assertEqual(self.send("482163"), (409, "A sync ran in the last ten minutes. Try again in 9 minutes."))
        self.assertEqual(self.starts, 1)
        self.now += 9 * 60
        self.assertEqual(self.send("482163")[0], 202)

    def test_a_failed_start_does_not_use_up_the_slot(self):
        self.m.functions.invoke.side_effect = ClientError({"Error": {"Code": "ServiceException"}}, "Invoke")
        self.assertEqual(self.send("482163")[0], 502)
        self.m.functions.invoke.side_effect = None
        self.assertEqual(self.send("482163")[0], 202)

    def test_only_six_plain_digits_count(self):
        for pin in ("4821", "4821630", "48216a", 482163, None, "\u0664\u0668\u0662\u0661\u0666\u0663"):
            self.assertEqual(self.send(pin)[0], 400)
        self.assertEqual(self.table.items, {})

    def test_shut_until_a_six_digit_pin_is_set(self):
        self.params["/sync-pin"] = "4821"
        self.assertEqual(self.send("482163")[0], 503)
        del self.params["/sync-pin"]
        self.assertEqual(self.send("482163")[0], 503)
        self.assertEqual(self.starts, 0)


if __name__ == "__main__":
    unittest.main()
