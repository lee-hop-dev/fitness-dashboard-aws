"""Run with: python -m unittest discover tests"""
import hashlib
import hmac
import importlib.util
import json
import os
import pathlib
import unittest
from unittest import mock

from botocore.exceptions import ClientError

os.environ.update(LOCK_TABLE="t", PIN_PARAMETER="/pin", KEY_PARAMETER="/key", AWS_DEFAULT_REGION="eu-west-2")
PATH = pathlib.Path(__file__).parents[1] / "cdk/fitness_dashboard_aws/lambda/unlock/handler.py"


class Table:
    def __init__(self):
        self.item, self.race = None, False

    def get_item(self, **_):
        return {"Item": dict(self.item)} if self.item else {}

    def put_item(self, Item, ExpressionAttributeValues, **_):
        if self.race or (self.item and self.item["tries"] != ExpressionAttributeValues[":seen"]):
            raise ClientError({"Error": {"Code": "ConditionalCheckFailedException"}}, "PutItem")
        self.item = Item

    def delete_item(self, **_):
        self.item = None


class Unlock(unittest.TestCase):
    def setUp(self):
        with mock.patch("boto3.client"), mock.patch("boto3.resource"):
            spec = importlib.util.spec_from_file_location("unlock", PATH)
            self.m = importlib.util.module_from_spec(spec)
            spec.loader.exec_module(self.m)
        self.m.table = Table()
        self.params = {"/pin": "4821", "/key": "secret"}
        self.m.ssm.get_parameters = lambda Names, **_: {
            "Parameters": [{"Name": n, "Value": self.params[n]} for n in Names if n in self.params]}
        self.now = 1_800_000_000
        patcher = mock.patch.object(self.m.time, "time", lambda: self.now)
        patcher.start()
        self.addCleanup(patcher.stop)

    def send(self, pin):
        r = self.m.handler({"body": json.dumps({"pin": pin})}, None)
        return r["statusCode"], json.loads(r["body"])["message"], r["headers"].get("Set-Cookie", "")

    def test_right_pin_gives_a_cookie_the_edge_accepts(self):
        status, _, cookie = self.send("4821")
        expires, sig = cookie.split(";")[0].removeprefix("tos=").split(".")
        self.assertEqual(status, 200)
        self.assertEqual(sig, hmac.new(b"secret", expires.encode(), hashlib.sha256).hexdigest())
        for flag in ("Secure", "HttpOnly", "SameSite=Lax"):
            self.assertIn(flag, cookie)

    def test_lockout_grows_and_blocks_even_the_right_pin(self):
        self.assertEqual([self.send("0000")[0] for _ in range(5)], [401] * 4 + [429])
        self.assertEqual(self.send("4821")[0], 429)
        self.now += 15 * 60
        self.assertEqual(self.send("0000")[1], "Too many wrong tries. Try again in 30 minutes.")
        self.now += 15 * 60
        self.assertEqual(self.send("4821")[0], 429)
        self.now += 15 * 60
        self.assertEqual(self.send("4821")[0], 200)
        self.assertIsNone(self.m.table.item)

    def test_wait_never_passes_a_day(self):
        self.assertEqual(self.m.wait_after(500), 86400)

    def test_parallel_guess_is_not_checked(self):
        self.m.table.race = True
        self.assertEqual(self.send("4821")[0], 429)

    def test_bad_input_costs_no_tries(self):
        for pin in ("12", "12345", "abcd", 4821, None, "٤٨٢١"):
            self.assertEqual(self.send(pin)[0], 400)
        self.assertIn("Max-Age=0", self.send("12")[2])
        self.assertEqual(self.m.handler({"body": "[]"}, None)["statusCode"], 400)
        self.assertIsNone(self.m.table.item)

    def test_locked_until_pin_is_set(self):
        del self.params["/pin"]
        self.assertEqual(self.send("0000")[0], 503)


if __name__ == "__main__":
    unittest.main()
