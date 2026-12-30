"""
POST /unlock: checks the site PIN and returns a signed cookie.

A 4-digit PIN has only 10,000 values, so wrong tries are counted across all
visitors. The first five are free. After that each one doubles the wait, from
15 minutes up to 24 hours. A correct PIN resets the count. Devices that are
already unlocked keep working throughout.
"""
import hashlib
import hmac
import json
import os
import re
import time

import boto3
from botocore.exceptions import ClientError

FREE_TRIES = 5
FIRST_WAIT = 15 * 60
LONGEST_WAIT = 24 * 60 * 60
COOKIE_DAYS = 90
# The sync page counts its own wrong tries, so neither PIN can lock out the other
LOCK_KEY = {"athlete_id": os.environ.get("LOCK_NAME", "site-lock"), "date": "attempts"}

ssm = boto3.client("ssm")
table = boto3.resource("dynamodb").Table(os.environ["LOCK_TABLE"])


def reply(status, message, cookie=None):
    headers = {"Content-Type": "application/json", "Cache-Control": "no-store"}
    if cookie:
        headers["Set-Cookie"] = cookie
    return {"statusCode": status, "headers": headers, "body": json.dumps({"message": message})}


def wait_after(tries):
    if tries < FREE_TRIES:
        return 0
    return min(FIRST_WAIT * 2 ** min(tries - FREE_TRIES, 10), LONGEST_WAIT)


def too_soon(seconds):
    minutes = max(1, -(-seconds // 60))
    text = f"{minutes} minute{'s' if minutes != 1 else ''}" if minutes < 90 else f"{-(-minutes // 60)} hours"
    return reply(429, f"Too many wrong tries. Try again in {text}.")


def claim_try(now):
    """Count this try before checking it. Returns (tries, None) or (None, reply)."""
    item = table.get_item(Key=LOCK_KEY, ConsistentRead=True).get("Item") or {}
    seen, next_ok = int(item.get("tries", 0)), int(item.get("next_ok", 0))
    if now < next_ok:
        return None, too_soon(next_ok - now)
    tries = seen + 1
    try:
        # Fails if another try got in first, so parallel guesses gain nothing.
        table.put_item(
            Item={**LOCK_KEY, "tries": tries, "next_ok": now + wait_after(tries)},
            ConditionExpression="attribute_not_exists(tries) OR tries = :seen",
            ExpressionAttributeValues={":seen": seen},
        )
    except ClientError as err:
        if err.response["Error"]["Code"] == "ConditionalCheckFailedException":
            return None, reply(429, "Busy. Try again in a moment.")
        raise
    return tries, None


def check_pin(pin, right, now):
    """None if the PIN is right. Otherwise the reply to send, with the try counted."""
    tries, refusal = claim_try(now)
    if refusal:
        return refusal
    if not hmac.compare_digest(pin.encode(), right.encode()):
        wait = wait_after(tries)
        if wait:
            return too_soon(wait)
        left = FREE_TRIES - tries
        return reply(401, f"Wrong PIN. {left} {'try' if left == 1 else 'tries'} left.")
    table.delete_item(Key=LOCK_KEY)
    return None


def read_pin(event):
    try:
        return json.loads(event.get("body") or "{}").get("pin")
    except (ValueError, AttributeError):
        return None


def read_parameters(*names):
    found = ssm.get_parameters(Names=list(names), WithDecryption=True)["Parameters"]
    values = {p["Name"]: p["Value"].strip() for p in found}
    return [values.get(n) for n in names]


def handler(event, context):
    pin = read_pin(event)
    if not isinstance(pin, str) or not re.fullmatch(r"[0-9]{4}", pin):
        # Also clears any old cookie. The deploy workflow relies on this to check
        # that CloudFront passes Set-Cookie through, without needing the PIN.
        return reply(400, "Enter 4 digits.", "tos=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Lax")

    right, key = read_parameters(os.environ["PIN_PARAMETER"], os.environ["KEY_PARAMETER"])
    if not (right and key):
        return reply(503, "The PIN has not been set up yet.")

    now = int(time.time())
    refusal = check_pin(pin, right, now)
    if refusal:
        return refusal

    expires = str(now + COOKIE_DAYS * 86400)
    signature = hmac.new(key.encode(), expires.encode(), hashlib.sha256).hexdigest()
    cookie = f"tos={expires}.{signature}; Path=/; Max-Age={COOKIE_DAYS * 86400}; Secure; HttpOnly; SameSite=Lax"
    return reply(200, "Unlocked", cookie)
