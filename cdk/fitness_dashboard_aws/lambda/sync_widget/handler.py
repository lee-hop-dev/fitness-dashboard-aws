"""
CloudWatch Custom Widget: last sync time

Shows when the collector last ran and links to it in the Lambda console.
Starting a sync needs an AWS sign-in. There is no public endpoint for it.
"""
import logging
from datetime import datetime, timezone

import boto3

logger = logging.getLogger()
logger.setLevel(logging.INFO)

logs_client = boto3.client("logs", region_name="eu-west-2")

COLLECTOR_NAME = "fitness-dashboard-data-collector"
LOG_GROUP = f"/aws/lambda/{COLLECTOR_NAME}"
CONSOLE_URL = (
    "https://eu-west-2.console.aws.amazon.com/lambda/home"
    f"?region=eu-west-2#/functions/{COLLECTOR_NAME}?tab=testing"
)


def get_last_sync_time():
    try:
        streams = logs_client.describe_log_streams(
            logGroupName=LOG_GROUP,
            orderBy="LastEventTime",
            descending=True,
            limit=1,
        )
        if not streams.get("logStreams"):
            return "No sync recorded yet"
        ts_ms = streams["logStreams"][0].get("lastEventTimestamp")
        if not ts_ms:
            return "Unknown"
        dt = datetime.fromtimestamp(ts_ms / 1000, tz=timezone.utc)
        return dt.strftime("%d %b %Y  %H:%M UTC")
    except Exception as e:
        return f"Unable to read: {e}"


def handler(event, context):
    last_sync = get_last_sync_time()
    return (
        '<div style="font-family:Arial,sans-serif;padding:16px 20px;">'
        '<p style="margin:0 0 4px;font-size:13px;color:#5f6b7a;">Last sync</p>'
        f'<p style="margin:0 0 16px;font-size:18px;font-weight:600;color:#16191f;">{last_sync}</p>'
        f'<a class="btn btn-primary" href="{CONSOLE_URL}" target="_blank">Open collector to run a sync</a>'
        '</div>'
    )
