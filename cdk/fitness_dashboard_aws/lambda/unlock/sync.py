"""
POST /sync/run: starts the collector, for the /sync page.

Nothing links to that page, but that is not what protects it. Every call needs:
  1. the site login, checked here as well as at the edge, because the API has an
     address of its own that anyone can call
  2. a separate 6-digit PIN, with its own count of wrong tries (see handler.py)
  3. ten minutes since the last sync that was started here

The collector always gets the same fixed request. Nothing a visitor sends
reaches it.
"""
import hashlib
import hmac
import json
import os
import re
import time

import boto3
from botocore.exceptions import ClientError

import handler as lock

GAP = 10 * 60
RAN_KEY = {"athlete_id": lock.LOCK_KEY["athlete_id"], "date": "last-run"}

functions = boto3.client("lambda")


def signed_in(event, key, now):
    """The same check the edge makes on every page (edge/site_lock.js)."""
    headers = {k.lower(): v for k, v in (event.get("headers") or {}).items()}
    for part in (headers.get("cookie") or "").split(";"):
        name, _, value = part.strip().partition("=")
        expires, _, signature = value.partition(".")
        if name != "tos" or not re.fullmatch(r"[0-9]{1,12}", expires) or int(expires) <= now:
            continue
        right = hmac.new(key.encode(), expires.encode(), hashlib.sha256).hexdigest()
        if hmac.compare_digest(right.encode(), signature.encode()):
            return True
    return False


def claim_run(now):
    """Take the one slot in each ten minutes. Returns the seconds left if it has gone."""
    try:
        lock.table.put_item(
            Item={**RAN_KEY, "ran": now},
            ConditionExpression="attribute_not_exists(ran) OR ran <= :before",
            ExpressionAttributeValues={":before": now - GAP},
        )
        return 0
    except ClientError as err:
        if err.response["Error"]["Code"] != "ConditionalCheckFailedException":
            raise
    item = lock.table.get_item(Key=RAN_KEY, ConsistentRead=True).get("Item") or {}
    return max(1, int(item.get("ran", now)) + GAP - now)


def handler(event, context):
    now = int(time.time())
    right, key = lock.read_parameters(os.environ["PIN_PARAMETER"], os.environ["KEY_PARAMETER"])
    if not key or not signed_in(event, key, now):
        return lock.reply(401, "Unlock the site first, then try again.")

    pin = lock.read_pin(event)
    if not isinstance(pin, str) or not re.fullmatch(r"[0-9]{6}", pin):
        return lock.reply(400, "Enter 6 digits.")
    if not right or not re.fullmatch(r"[0-9]{6}", right):
        return lock.reply(503, "The sync PIN has not been set up yet. It needs to be 6 digits.")

    refusal = lock.check_pin(pin, right, now)
    if refusal:
        return refusal

    left = claim_run(now)
    if left:
        minutes = -(-left // 60)
        return lock.reply(409, f"A sync ran in the last ten minutes. Try again in {minutes} minute{'s' if minutes != 1 else ''}.")
    try:
        functions.invoke(
            FunctionName=os.environ["COLLECTOR_FUNCTION"],
            InvocationType="Event",
            Payload=json.dumps({"source": "sync-page"}).encode(),
        )
    except ClientError:
        lock.table.delete_item(Key=RAN_KEY)
        return lock.reply(502, "The sync could not be started. Try again.")
    return lock.reply(202, "Sync started.")
