"""
Lambda Data Collector - Phase 2.2
Replaces GitHub Actions / collect_data.py workflow.

Fetches from Intervals.icu API and writes to DynamoDB.
Triggered by EventBridge on schedule (06:00 UTC daily).

Athlete ID: 5718022 (i5718022 prefix in API calls)
Auth: Basic auth with "API_KEY" as username + actual key as password
"""

import base64
import json
import logging
import os
import time
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone
from decimal import Decimal

import boto3
from boto3.dynamodb.conditions import Key

logger = logging.getLogger()
logger.setLevel(logging.INFO)

# ── AWS clients ───────────────────────────────────────────────────────────────
dynamodb = boto3.resource("dynamodb")
secrets_client = boto3.client("secretsmanager")
s3_client = boto3.client("s3")

ATHLETE_ID = "5718022"
INTERVALS_BASE_URL = "https://intervals.icu/api/v1"

# Table names (set via Lambda env vars)
ACTIVITIES_TABLE = os.environ.get("ACTIVITIES_TABLE", "fitness-activities")
WELLNESS_TABLE   = os.environ.get("WELLNESS_TABLE",   "fitness-wellness")
CURVES_TABLE     = os.environ.get("CURVES_TABLE",     "fitness-curves")

INTERVALS_SECRET_NAME = os.environ.get(
    "INTERVALS_SECRET_NAME", "fitness-dashboard/intervals-api-key"
)
STRAVA_SECRET_NAME = os.environ.get(
    "STRAVA_SECRET_NAME", "fitness-dashboard/strava-credentials"
)
FRONTEND_BUCKET = os.environ.get("FRONTEND_BUCKET", "")


def _decode_polyline(encoded: str) -> list:
    """
    Decode a Google-encoded polyline string into [[lat, lng], ...] pairs.
    Strava map.polyline uses this format. No external library required.
    Returns list of [lat, lng] float pairs.
    """
    coords = []
    index = 0
    lat = 0
    lng = 0
    while index < len(encoded):
        # Decode latitude delta
        result, shift, b = 0, 0, 0
        while True:
            b = ord(encoded[index]) - 63
            index += 1
            result |= (b & 0x1F) << shift
            shift += 5
            if b < 0x20:
                break
        dlat = ~(result >> 1) if result & 1 else result >> 1
        lat += dlat

        # Decode longitude delta
        result, shift, b = 0, 0, 0
        while True:
            b = ord(encoded[index]) - 63
            index += 1
            result |= (b & 0x1F) << shift
            shift += 5
            if b < 0x20:
                break
        dlng = ~(result >> 1) if result & 1 else result >> 1
        lng += dlng

        coords.append([lat / 1e5, lng / 1e5])
    return coords


def paginate_query(table, **kwargs) -> list:
    """Exhaust DynamoDB Query pagination and return all matching items."""
    items = []
    while True:
        resp = table.query(**kwargs)
        items.extend(resp.get("Items", []))
        last = resp.get("LastEvaluatedKey")
        if not last:
            break
        kwargs["ExclusiveStartKey"] = last
    return items


def get_intervals_api_key() -> str:
    """
    Retrieve Intervals.icu API key from Secrets Manager.
    Handles both storage formats:
      - Plain string:  "abc123"
      - JSON object:   {"api_key": "abc123"} or any single-value dict
    """
    response = secrets_client.get_secret_value(SecretId=INTERVALS_SECRET_NAME)
    secret = response["SecretString"]

    # If stored as JSON key/value pair, extract the actual key value
    try:
        parsed = json.loads(secret)
        if isinstance(parsed, dict):
            for key in ("api_key", "value", "key", "secret", "intervals_api_key"):
                if key in parsed:
                    logger.info(f"Extracted API key from JSON secret using key: '{key}'")
                    return parsed[key]
            first_val = next(iter(parsed.values()))
            logger.info("Extracted API key from JSON secret (first value)")
            return first_val
    except (json.JSONDecodeError, StopIteration):
        pass  # Not JSON, treat as plain string

    logger.info("Using API key as plain string")
    return secret



def intervals_get(path: str, api_key: str, params: dict = None) -> dict | list:
    """Make an authenticated GET request to the Intervals.icu API."""
    url = f"{INTERVALS_BASE_URL}/{path}"
    if params:
        # Handle list values correctly (e.g. curves=["90d"] -> curves=90d)
        # urllib.parse.urlencode does not handle lists like requests does
        parts = []
        for k, v in params.items():
            if isinstance(v, list):
                for item in v:
                    parts.append(f"{urllib.parse.quote(str(k))}={urllib.parse.quote(str(item))}")
            else:
                parts.append(f"{urllib.parse.quote(str(k))}={urllib.parse.quote(str(v))}")
        url += "?" + "&".join(parts)

    # Intervals.icu uses Basic auth: username="API_KEY", password=<actual key>
    credentials = base64.b64encode(f"API_KEY:{api_key}".encode()).decode()
    req = urllib.request.Request(
        url,
        headers={
            "Authorization": f"Basic {credentials}",
            "Accept": "application/json",
            "User-Agent": "FitnessDashboard/2.0 (AWS Lambda Data Collector)",
        },
    )
    with urllib.request.urlopen(req) as response:
        return json.loads(response.read().decode())


def float_to_decimal(obj):
    """Recursively convert floats to Decimal for DynamoDB compatibility."""
    if isinstance(obj, float):
        return Decimal(str(obj))
    if isinstance(obj, dict):
        return {k: float_to_decimal(v) for k, v in obj.items()}
    if isinstance(obj, list):
        return [float_to_decimal(i) for i in obj]
    return obj


# ── Sync functions ────────────────────────────────────────────────────────────

def sync_activities(api_key: str, days: int = 400) -> int:
    """
    Fetch recent activities from Intervals.icu and upsert into DynamoDB.
    Uses the /athlete/{id}/activities endpoint.
    Fetches last 400 days by default to populate the 1-year heatmap and
    rowing/running all-time PBs. Pass days=1095 for a 3-year backfill.

    Field names follow the Intervals.icu OpenAPI spec exactly.
    Key fields stored as-is from the API:
      type                  — sport type (Ride, Run, VirtualRide, etc.)
      icu_training_load     — TSS equivalent
      icu_average_watts     — average power
      icu_weighted_avg_watts— normalised power
      icu_intensity         — intensity factor on 0-100+ scale (NOT 0.0-1.0)
                              — frontend divides by 100 to show 0.90 etc.
      icu_ftp               — FTP at time of activity
      icu_w_prime           — W\'bal
      icu_weight            — weight at time of activity
      average_heartrate     — average HR (NOT average_hr)
      max_heartrate         — max HR
      total_elevation_gain  — elevation gain (NOT elevation_gain)
      distance              — distance in metres
      moving_time           — moving time in seconds

    Strava stub activities (containing \'_note\' field) are skipped.
    """
    table = dynamodb.Table(ACTIVITIES_TABLE)

    oldest = (datetime.now(timezone.utc) - timedelta(days=days)).strftime("%Y-%m-%d")
    newest = datetime.now(timezone.utc).strftime("%Y-%m-%d")

    # limit=500 ensures we capture all activities in the date range.
    # Intervals.icu default limit is lower and silently truncates results.
    activities = intervals_get(
        f"athlete/{ATHLETE_ID}/activities",
        api_key,
        params={"oldest": oldest, "newest": newest, "limit": 500},
    )

    count = 0
    skipped = 0
    with table.batch_writer() as batch:
        for activity in activities:
            # Filter out Strava stub activities — they contain _note and no useful data
            if "_note" in activity or not activity.get("type"):
                skipped += 1
                continue

            item = float_to_decimal(activity)
            item["athlete_id"] = ATHLETE_ID
            # activity_id from Intervals is numeric; store as string for DynamoDB sort key
            item["activity_id"] = str(activity.get("id", ""))
            # Normalise date field for GSI sort key (use start_date_local, truncate to date)
            item["start_date"] = str(activity.get("start_date_local", ""))[:10]
            batch.put_item(Item=item)
            count += 1

    logger.info(f"Synced {count} activities, skipped {skipped} Strava stubs")
    return count


def sync_wellness(api_key: str) -> int:
    """
    Fetch wellness data from Intervals.icu and upsert into DynamoDB.
    Uses the /athlete/{id}/wellness endpoint.
    Wellness includes CTL, ATL, TSB, HRV, sleep, weight, resting HR.
    These values are computed by Intervals.icu — never recalculated client-side.
    """
    table = dynamodb.Table(WELLNESS_TABLE)

    oldest = (datetime.now(timezone.utc) - timedelta(days=90)).strftime("%Y-%m-%d")
    newest = datetime.now(timezone.utc).strftime("%Y-%m-%d")

    wellness_data = intervals_get(
        f"athlete/{ATHLETE_ID}/wellness",
        api_key,
        params={"oldest": oldest, "newest": newest},
    )

    count = 0
    with table.batch_writer() as batch:
        for entry in wellness_data:
            item = float_to_decimal(entry)
            item["athlete_id"] = ATHLETE_ID
            item["date"] = str(entry.get("id", ""))  # Intervals uses 'id' as the date
            batch.put_item(Item=item)
            count += 1

    logger.info(f"Synced {count} wellness entries")
    return count


def sync_curve(api_key: str, endpoint: str, sport_type: str, curve_key: str) -> bool:
    """
    Generic curve sync: fetches from Intervals.icu, writes to DynamoDB curves table,
    and writes the raw response to S3 as a static JSON file for the frontend.

    S3 filenames match what the pages fetch directly:
      power → data/power_curves_90d.json
      pace  → data/pace_curves_90d.json
      hr    → data/hr_curves_90d.json

    Intervals computes all curves — never recalculate client-side.
    """
    table = dynamodb.Table(CURVES_TABLE)
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")

    data = intervals_get(
        f"athlete/{ATHLETE_ID}/{endpoint}",
        api_key,
        # The app tells these apart by id. Older pages read them by position, so
        # new ones go on the end.
        params={"type": sport_type, "curves": ["90d", "all", "1y"]},
    )

    if not data:
        logger.warning(f"No data returned for {curve_key}")
        return False

    # Write to DynamoDB (for API Gateway endpoint)
    item = float_to_decimal(data) if isinstance(data, dict) else {"raw": float_to_decimal(data)}
    item["athlete_id"] = ATHLETE_ID
    item["curve_type_date"] = f"{curve_key}#{today}"
    item["fetched_date"] = today
    table.put_item(Item=item)
    logger.info(f"Synced {curve_key} curves to DynamoDB")

    # Write to S3 (for direct static file fetch by cycling/running pages)
    if FRONTEND_BUCKET:
        s3_key = f"data/{curve_key}_curves_90d.json"
        s3_client.put_object(
            Bucket=FRONTEND_BUCKET,
            Key=s3_key,
            Body=json.dumps(data),
            ContentType="application/json",
            CacheControl="public, max-age=300",
        )
        logger.info(f"Wrote {s3_key} to s3://{FRONTEND_BUCKET}/{s3_key}")

    return True


def sync_all_curves(api_key: str) -> dict:
    """Sync power (Ride), pace (Run) and HR (Run) curves — matching collect_data.py."""
    results = {}
    curves = [
        ("power-curves",  "Ride", "power"),
        ("pace-curves",   "Run",  "pace"),
        ("hr-curves",     "Run",  "hr"),
    ]
    for endpoint, sport, key in curves:
        try:
            results[key] = sync_curve(api_key, endpoint, sport, key)
        except Exception as e:
            logger.error(f"{key} curves sync failed: {e}")
            results[f"{key}_error"] = str(e)
    return results


# Sprint, 1, 5 and 20 minutes
PEAK_SECS = [5, 60, 300, 1200]


def sync_ride_peaks(api_key: str, days: int = 400) -> int:
    """
    Best power inside each ride at a few lengths, for the race chart.

    One call covers every ride. Intervals.icu works the figures out. A ride too
    short for a length has nothing to give for it, which stays missing.
    """
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    data = intervals_get(
        f"athlete/{ATHLETE_ID}/activity-power-curves",
        api_key,
        params={"oldest": _dash_days_ago(days), "newest": today, "type": "Ride",
                "secs": ",".join(map(str, PEAK_SECS))},
    )
    rides = {str(c["id"]): c.get("watts") or [] for c in data.get("curves") or [] if c.get("id")}
    if not rides:
        logger.warning("No ride peaks returned")
        return 0
    # Kept like the curves, so a day when the call fails still has the last good set
    dynamodb.Table(CURVES_TABLE).put_item(Item={
        "athlete_id": ATHLETE_ID,
        "curve_type_date": f"ride-peaks#{today}",
        "fetched_date": today,
        "secs": data.get("secs") or PEAK_SECS,
        "watts": float_to_decimal(rides),
    })
    logger.info(f"Synced peaks for {len(rides)} rides")
    return len(rides)


def get_running_pbs(api_key: str) -> dict:
    """
    Read all-time running PBs directly from Intervals.icu pace-curves endpoint
    using curves=all. This is the same authoritative source as the Intervals UI.
    Reads distance[] and values[] arrays to find exact 5k and 10k times.
    """
    data = intervals_get(
        f"athlete/{ATHLETE_ID}/pace-curves",
        api_key,
        params={"type": "Run", "curves": ["all"]},
    )
    if not data:
        logger.warning("No all-time pace curve returned")
        return {}

    curve = None
    if isinstance(data, dict) and data.get("list"):
        curve = data["list"][0]
    elif isinstance(data, list) and data:
        curve = data[0]

    if not curve:
        return {}

    distances = curve.get("distance", [])
    times     = curve.get("values", [])

    if not isinstance(distances, list):
        logger.warning("Pace curve distance field is not an array")
        return {}

    pbs = {}
    for target, key in [(5000, "pb_5k"), (10000, "pb_10k"), (21097, "pb_half_marathon")]:
        idx = next(
            (i for i, d in enumerate(distances) if abs(float(d) - target) < 50),
            None,
        )
        if idx is not None and times[idx]:
            pbs[key] = round(float(times[idx]), 1)
            mins, secs = divmod(int(pbs[key]), 60)
            logger.info(f"{key}: {pbs[key]}s ({mins}:{secs:02d})")
        else:
            logger.info(f"{key}: not found in all-time pace curve")

    return pbs


def sync_athlete(api_key: str) -> dict:
    """
    Fetch athlete profile from Intervals.icu and persist to wellness table.
    Running PBs are read from the Intervals all-time pace curve — the same
    authoritative source Intervals.icu UI uses. No activity scanning.
    """
    table = dynamodb.Table(WELLNESS_TABLE)

    athlete = intervals_get(f"athlete/{ATHLETE_ID}", api_key)

    pbs = get_running_pbs(api_key)
    logger.info(f"Running PBs from Intervals all-time pace curve: {pbs}")

    item = float_to_decimal(athlete)
    item["athlete_id"] = ATHLETE_ID
    item["date"]       = "athlete_profile"
    item["updated_at"] = datetime.now(timezone.utc).isoformat()
    for k, v in pbs.items():
        item[k] = float_to_decimal(v)

    table.put_item(Item=item)
    logger.info("Synced athlete profile with running PBs")
    return item


# ── Strava helpers ────────────────────────────────────────────────────────────

def get_strava_creds() -> dict:
    """Retrieve Strava credentials from Secrets Manager.
    Returns dict with client_id, client_secret, refresh_token."""
    response = secrets_client.get_secret_value(SecretId=STRAVA_SECRET_NAME)
    return json.loads(response["SecretString"])


def strava_get_access_token(creds: dict) -> str:
    """Exchange Strava refresh token for a fresh access token."""
    data = urllib.parse.urlencode({
        "client_id":     creds["client_id"],
        "client_secret": creds["client_secret"],
        "refresh_token": creds["refresh_token"],
        "grant_type":    "refresh_token",
    }).encode()
    req = urllib.request.Request(
        "https://www.strava.com/oauth/token",
        data=data,
        method="POST",
        headers={
            "Content-Type": "application/x-www-form-urlencoded",
            "User-Agent": "FitnessDashboard/2.0 (AWS Lambda Data Collector)",
        },
    )
    with urllib.request.urlopen(req) as resp:
        return json.loads(resp.read().decode())["access_token"]


def strava_get(endpoint: str, access_token: str, params: dict = None) -> dict | list | None:
    """Make an authenticated GET request to the Strava API with retry + rate-limit handling."""
    url = f"https://www.strava.com/api/v3/{endpoint}"
    if params:
        url += "?" + urllib.parse.urlencode(params)
    for attempt in range(3):
        try:
            time.sleep(0.3)  # respect Strava rate limits
            req = urllib.request.Request(
                url,
                headers={
                    "Authorization": f"Bearer {access_token}",
                    "User-Agent": "FitnessDashboard/2.0 (AWS Lambda Data Collector)",
                },
            )
            with urllib.request.urlopen(req) as resp:
                return json.loads(resp.read().decode())
        except urllib.error.HTTPError as e:
            if e.code == 429:
                logger.warning("Strava rate limited, sleeping 60s...")
                time.sleep(60)
                continue
            logger.error(f"Strava HTTP error {e.code} for {endpoint}: {e}")
            if attempt == 2:
                return None
            time.sleep(5 * (attempt + 1))
        except Exception as e:
            logger.error(f"Strava request failed for {endpoint}: {e}")
            if attempt == 2:
                return None
            time.sleep(5 * (attempt + 1))
    return None


def sync_segments(activities: list, access_token: str) -> dict:
    """
    Build segment data from the most recent Strava activity for each sport.
    Only includes segments where pr_rank is 1, 2 or 3 (PR / top-3 personal best).

    Mirrors V1 build_segments() in collect_data.py exactly.
    Writes the result to data/segments.json in the S3 frontend bucket.
    """
    CYCLING_TYPES = ("Ride", "VirtualRide")
    RUNNING_TYPES = ("Run", "VirtualRun")

    segments = {"cycling": [], "running": []}

    # Only activities that came from / have a Strava ID
    strava_acts = [a for a in activities if a.get("strava_id")]
    cycling_candidates = [a for a in strava_acts if a.get("type") in CYCLING_TYPES]
    running_candidates = [a for a in strava_acts if a.get("type") in RUNNING_TYPES]

    logger.info(
        f"Segment candidates — cycling: {len(cycling_candidates)}, "
        f"running: {len(running_candidates)}"
    )

    def fetch_efforts(candidates: list, sport: str) -> tuple[dict | None, list]:
        """Try up to 5 recent activities; return the first one that has segment efforts."""
        for act in candidates[:5]:
            data = strava_get(
                f"activities/{act['strava_id']}",
                access_token,
                params={"include_all_efforts": "true"},
            )
            efforts = data.get("segment_efforts", []) if data else []
            if efforts:
                logger.info(
                    f"Found {len(efforts)} {sport} segments in "
                    f"'{act.get('name', act['strava_id'])}' ({act.get('date', '')})"
                )
                return act, efforts
            else:
                logger.info(
                    f"No segments in '{act.get('name', act['strava_id'])}' "
                    f"({act.get('date', '')}), trying next"
                )
        logger.info(f"No segments found in last {min(5, len(candidates))} {sport} activities")
        return None, []

    def build_entries(activity: dict, efforts: list, sport: str) -> list:
        entries = []
        for e in efforts:
            pr_rank = e.get("pr_rank")
            if pr_rank is None or pr_rank > 3:
                continue

            seg   = e.get("segment", {})
            stats = e.get("athlete_segment_stats", {})

            achievement = {1: "gold", 2: "silver", 3: "bronze"}.get(pr_rank)

            entry = {
                "id":             seg.get("id"),
                "name":           seg.get("name", ""),
                "distance":       seg.get("distance", 0),
                "avg_grade":      seg.get("average_grade", 0),
                "max_grade":      seg.get("maximum_grade", 0),
                "climb_category": seg.get("climb_category", 0),
                "elevation_gain": (seg.get("elevation_high", 0) or 0)
                                  - (seg.get("elevation_low", 0) or 0),

                "time":           e.get("elapsed_time", 0),
                "moving_time":    e.get("moving_time", 0),
                "date":           activity.get("date", ""),
                "activity_name":  activity.get("name", ""),

                "pr_rank":        pr_rank,
                "kom_rank":       e.get("kom_rank"),
                "pr_time":        stats.get("pr_elapsed_time"),
                "pr_date":        stats.get("pr_date"),
                "effort_count":   stats.get("effort_count"),

                "avg_hr":         e.get("average_heartrate"),
                "max_hr":         e.get("max_heartrate"),
                "avg_cadence":    e.get("average_cadence"),

                "achievement":    achievement,
                "is_pr":          pr_rank == 1,
            }
            if sport == "cycling":
                entry["avg_power"] = e.get("average_watts")

            entries.append(entry)
        return entries

    act, efforts = fetch_efforts(cycling_candidates, "cycling")
    if act:
        segments["cycling"] = build_entries(act, efforts, "cycling")

    act, efforts = fetch_efforts(running_candidates, "running")
    if act:
        segments["running"] = build_entries(act, efforts, "running")

    cycling_prs = sum(1 for s in segments["cycling"] if s["is_pr"])
    running_prs = sum(1 for s in segments["running"] if s["is_pr"])
    logger.info(
        f"Segments built — cycling: {len(segments['cycling'])} "
        f"({cycling_prs} PRs), running: {len(segments['running'])} ({running_prs} PRs)"
    )

    # Write to S3 frontend bucket
    if FRONTEND_BUCKET:
        s3_client.put_object(
            Bucket=FRONTEND_BUCKET,
            Key="data/segments.json",
            Body=json.dumps(segments),
            ContentType="application/json",
            CacheControl="public, max-age=300",
        )
        logger.info(f"Wrote segments.json to s3://{FRONTEND_BUCKET}/data/segments.json")
    else:
        logger.warning("FRONTEND_BUCKET not set — segments.json not written to S3")

    return segments


# ── Phase 8: Activity stream sync ─────────────────────────────────────────────

def _should_include_segment(effort: dict) -> bool:
    """
    Segment filter for Phase 8 stream JSON.
    Include if: personal top-3 PR, overall Strava top-10, or age-group top-10.
    Everything else is discarded at collection time — not stored, not sent to browser.
    """
    pr_rank  = effort.get("pr_rank")
    kom_rank = effort.get("kom_rank")
    qom_rank = effort.get("qom_rank")

    personal_top3   = pr_rank  is not None and pr_rank  <= 3
    overall_top10   = kom_rank is not None and kom_rank <= 10
    age_group_top10 = qom_rank is not None and qom_rank <= 10

    return personal_top3 or overall_top10 or age_group_top10


def _fetch_stream_data(activity_id: str, api_key: str) -> dict:
    """
    Fetch raw activity streams from Intervals.icu.
    Returns a dict keyed by stream type, each value being the data array.
    activity_id must include the 'i' prefix (e.g. 'i135229442').

    Correct endpoint: /api/v1/activity/{id}/streams.json
    Note: 'activity' singular (not athlete/.../activities), .json suffix required.
    Ref: https://forum.intervals.icu/t/access-activities-streams-via-api/101065
    """
    raw = intervals_get(
        f"activity/{activity_id}/streams.json",
        api_key,
    )
    # Intervals returns a list of {type, data[]} objects — normalise to dict
    if isinstance(raw, list):
        return {item["type"]: item.get("data", []) for item in raw if "type" in item}
    if isinstance(raw, dict):
        return raw
    return {}



def _fetch_strava_activity_data(strava_id: str, access_token: str) -> tuple:
    """
    Fetch Strava activity — extracts qualifying segment efforts, GPS polyline,
    and kudos count from a single API call.
    Returns (segments, latlng_pairs, kudos_count).

    segments: list of qualifying segment dicts (PR top-3 / overall top-10 / AG top-10)
    latlng_pairs: list of [lat, lng] pairs decoded from map.polyline, or [] if unavailable
    kudos_count: int from activity kudos_count field (no separate API call needed)

    Replaces _fetch_qualifying_segments — combines into one Strava call for efficiency.
    """
    data = strava_get(
        f"activities/{strava_id}",
        access_token,
        params={"include_all_efforts": "true"},
    )
    if not data:
        return [], [], 0

    # Decode GPS polyline — Strava map.polyline is the full-resolution track
    latlng_pairs = []
    polyline = data.get("map", {}).get("polyline") or ""
    if polyline:
        try:
            latlng_pairs = _decode_polyline(polyline)
            logger.info(f"Strava {strava_id}: decoded {len(latlng_pairs)} GPS points from polyline")
        except Exception as e:
            logger.warning(f"Polyline decode failed for strava_id={strava_id}: {e}")

    # Filter segment efforts
    efforts = data.get("segment_efforts", [])
    segments = []
    for effort in efforts:
        if not _should_include_segment(effort):
            continue
        seg = effort.get("segment", {})
        segments.append({
            "name":           seg.get("name", ""),
            "distance_m":     seg.get("distance", 0),
            "elapsed_time_s": effort.get("elapsed_time", 0),
            "pr_rank":        effort.get("pr_rank"),
            "kom_rank":       effort.get("kom_rank"),
            "qom_rank":       effort.get("qom_rank"),
            "segment_id":     str(seg.get("id", "")),
        })
    kudos_count = int(data.get("kudos_count", 0))
    logger.info(
        f"Strava {strava_id}: {len(efforts)} total segment efforts, "
        f"{len(segments)} qualifying (PR top-3 / overall top-10 / AG top-10), "
        f"{kudos_count} kudos"
    )
    return segments, latlng_pairs, kudos_count


def _build_laps_and_meta(raw: dict) -> tuple:
    """
    Shape a raw Intervals.icu Activity object (with icu_intervals) into the
    (laps, meta) tuple written to stream JSON. Pure function — shared by the
    batch fetch (WP9) and the per-activity fallback so both paths produce an
    identical payload shape. See docstring below for the verified field audit.
    """
    if not isinstance(raw, dict):
        return [], {}
    meta = {
        # ── Identity & display ────────────────────────────────────────────
        "name":                   raw.get("name", ""),
        "start_date_local":       raw.get("start_date_local", ""),
        # ── Duration & distance ───────────────────────────────────────────
        "moving_time":            raw.get("moving_time"),
        "elapsed_time":           raw.get("elapsed_time"),
        "distance":               raw.get("distance"),
        "average_speed":          raw.get("average_speed"),
        "max_speed":              raw.get("max_speed"),
        "pace":                   raw.get("pace"),
        # ── Heart rate ────────────────────────────────────────────────────
        "average_heartrate":      raw.get("average_heartrate"),
        "max_heartrate":          raw.get("max_heartrate"),
        "athlete_max_hr":         raw.get("athlete_max_hr"),
        "lthr":                   raw.get("lthr"),
        "icu_resting_hr":         raw.get("icu_resting_hr"),
        "icu_hr_zones":           raw.get("icu_hr_zones"),
        "icu_hr_zone_times":      raw.get("icu_hr_zone_times"),
        # ── Cadence & stride ──────────────────────────────────────────────
        "average_cadence":        raw.get("average_cadence"),
        "average_stride":         raw.get("average_stride"),
        # ── Power (Ride-only; null elsewhere) ─────────────────────────────
        "icu_ftp":                raw.get("icu_ftp"),
        "icu_average_watts":      raw.get("icu_average_watts"),
        "icu_weighted_avg_watts": raw.get("icu_weighted_avg_watts"),
        "icu_w_prime":            raw.get("icu_w_prime"),
        "icu_variability_index":  raw.get("icu_variability_index"),
        "icu_efficiency_factor":  raw.get("icu_efficiency_factor"),
        "icu_joules":             raw.get("icu_joules"),
        "icu_joules_above_ftp":   raw.get("icu_joules_above_ftp"),
        "icu_power_zones":        raw.get("icu_power_zones"),
        "icu_zone_times":         raw.get("icu_zone_times"),
        "decoupling":             raw.get("decoupling"),
        "strain_score":           raw.get("strain_score"),
        # ── Run-only ──────────────────────────────────────────────────────
        "pace_zones":             raw.get("pace_zones"),
        "pace_zone_times":        raw.get("pace_zone_times"),
        "gap_zone_times":         raw.get("gap_zone_times"),
        "gap":                    raw.get("gap"),
        # ── Training load ─────────────────────────────────────────────────
        "icu_training_load":      raw.get("icu_training_load"),
        "icu_intensity":          raw.get("icu_intensity"),   # 0-100 scale
        "hr_load":                raw.get("hr_load"),
        "pace_load":              raw.get("pace_load"),
        "power_load":             raw.get("power_load"),
        "hr_load_type":           raw.get("hr_load_type"),
        "trimp":                  raw.get("trimp"),
        "polarization_index":     raw.get("polarization_index"),
        # ── Weight & context ──────────────────────────────────────────────
        "icu_weight":             raw.get("icu_weight"),
        # ── Elevation (null for indoor) ───────────────────────────────────
        "total_elevation_gain":   raw.get("total_elevation_gain"),
        "total_elevation_loss":   raw.get("total_elevation_loss"),
        "min_altitude":           raw.get("min_altitude"),
        "max_altitude":           raw.get("max_altitude"),
        # ── Source / context ──────────────────────────────────────────────
        "source":                 raw.get("source"),
        "device_name":            raw.get("device_name"),
        "trainer":                raw.get("trainer"),
        "has_segments":           raw.get("has_segments"),
    }
    intervals = raw.get("icu_intervals", [])
    if not isinstance(intervals, list):
        return [], meta
    laps = []
    lap_num = 0
    for interval in intervals:
        # icu_intervals includes all interval types (RECOVERY, LAP, ACTIVE etc)
        # Include all — frontend can filter/display as needed
        lap_num += 1
        laps.append({
            "lap":         lap_num,
            "type":        interval.get("type"),
            "elapsed_s":   interval.get("elapsed_time", 0),
            "distance_m":  interval.get("distance"),
            "avg_watts":   interval.get("average_watts"),
            "np_watts":    interval.get("weighted_average_watts"),
            "avg_hr":      interval.get("average_heartrate"),
            "max_hr":      interval.get("max_heartrate"),
            "avg_cadence": interval.get("average_cadence"),
            "avg_speed":   interval.get("average_speed"),
            "zone":        interval.get("zone"),
            "label":       interval.get("label"),
            "start_time":  interval.get("start_time"),
            "end_time":    interval.get("end_time"),
        })
    return laps, meta


def _fetch_activity_details_batch(activity_ids: list, api_key: str) -> dict:
    """
    WP9 — Fetch meta + laps for MANY activities in ONE Intervals.icu call.

    Endpoint: /api/v1/athlete/{athleteId}/activities/{ids}?intervals=true
    (verified against the Intervals OpenAPI spec 2026-07-16: accepts a
    comma-separated id list and returns Activity[] including icu_intervals).

    Replaces N per-activity `activity/{id}?intervals=true` calls with one
    call per sync window. Streams still require per-activity calls — the
    spec confirms no endpoint returns streams together with activity data.

    Returns {activity_id: raw_activity_dict}. Missing activities are simply
    absent (the API ignores unknown ids); per the spec, activities sourced
    from Strava may come back as empty stubs — callers must fall back to
    _fetch_laps for any id that is missing or lacks core fields.
    """
    if not activity_ids:
        return {}
    try:
        ids_csv = ",".join(activity_ids)
        raw_list = intervals_get(
            f"athlete/{ATHLETE_ID}/activities/{ids_csv}",
            api_key,
            params={"intervals": "true"},
        )
        if not isinstance(raw_list, list):
            logger.warning("Batch activity fetch returned non-list — falling back to per-activity calls")
            return {}
        out = {}
        for raw in raw_list:
            if isinstance(raw, dict) and raw.get("id"):
                out[str(raw["id"])] = raw
        logger.info(f"Batch activity fetch: requested {len(activity_ids)}, received {len(out)}")
        return out
    except Exception as e:
        logger.warning(f"Batch activity fetch failed ({e}) — falling back to per-activity calls")
        return {}


def _fetch_laps(activity_id: str, api_key: str) -> tuple:
    """
    Fetch lap/interval data and full activity metrics from Intervals.icu.
    Returns (laps, meta). Meta contains all fields required by the frontend
    summary + hero panels — everything pre-calculated by Intervals, no
    browser-side recalculation needed.
    Single API call — reuses the activity detail endpoint for laps.
    activity_id must include the 'i' prefix (e.g. 'i135229442').

    Correct endpoint: /api/v1/activity/{id}?intervals=true
    Ref: https://forum.intervals.icu/t/solved-how-to-fetch-lap-interval-data-via-api/126341

    Field audit (2026-04 — verified against live DynamoDB rows):
      Universal (present on Ride/Run/Row, though some null on very short sessions):
        moving_time, distance, average_speed, pace, max_speed,
        average_heartrate, max_heartrate, athlete_max_hr,
        average_cadence (unit differs per sport: rpm/spm/strokes-per-min),
        average_stride, icu_training_load, icu_weight,
        polarization_index, trimp, icu_hr_zones, icu_hr_zone_times,
        hr_load, hr_load_type
      Ride-only (null for Run/Row):
        icu_average_watts, icu_weighted_avg_watts, icu_w_prime,
        icu_variability_index, icu_efficiency_factor, icu_joules,
        icu_intensity (0-100 scale, divide by 100 for display),
        decoupling (already a %), icu_zone_times (power),
        strain_score, power_load
      Run-only (null for Ride/Row):
        pace_zone_times, pace_load, gap
      Sport-specific FTP:
        icu_ftp — sport-specific FTP at activity time (Ride or Run)
      Elevation (null for indoor):
        total_elevation_gain, total_elevation_loss
    """
    try:
        raw = intervals_get(
            f"activity/{activity_id}",
            api_key,
            params={"intervals": "true"},
        )
        return _build_laps_and_meta(raw)
    except Exception as e:
        logger.warning(f"Laps fetch failed for {activity_id}: {e}")
        return [], {}


def sync_streams_14d(api_key: str, access_token: str) -> dict:
    """
    Phase 8 — Proactive 14-day stream sync.

    For each activity in the last 14 days:
      1. Fetch streams (power, HR, cadence, GPS etc) from Intervals.icu
      2. Fetch kudos count from Strava (count only, one-time snapshot)
      3. Fetch and filter segment efforts (PR top-3, overall top-10, AG top-10)
      4. Lap splits + full activity metrics from one batched Intervals.icu
         call for the whole window (WP9), per-activity fallback for stubs
      5. Write combined payload to S3: data/streams/{activity_id}.json

    The payload includes all Intervals pre-calculated values (TSS/NP/IF/VI/
    decoupling/work etc) in the top level — frontend reads directly, no
    client-side recalculation. See _fetch_laps() meta block for full field list.

    Files are Lambda-managed — never overwritten by frontend deploys.
    CloudFront serves them as static assets — no Lambda in the page load path.

    Idempotent: safe to re-run; overwrites existing stream files.
    Can be triggered on-demand via {"refresh_streams": true} event payload.
    """
    if not FRONTEND_BUCKET:
        logger.warning("FRONTEND_BUCKET not set — stream files not written to S3")
        return {"error": "FRONTEND_BUCKET not set"}

    cutoff = datetime.now(timezone.utc) - timedelta(days=14)
    cutoff_str = cutoff.strftime("%Y-%m-%d")

    # Pull 14-day activities from DynamoDB
    table = dynamodb.Table(ACTIVITIES_TABLE)
    scan_result = table.scan(
        FilterExpression="athlete_id = :aid AND start_date >= :cutoff",
        ExpressionAttributeValues={
            ":aid":    ATHLETE_ID,
            ":cutoff": cutoff_str,
        },
        ProjectionExpression="activity_id, #t, strava_id, start_date",
        ExpressionAttributeNames={"#t": "type"},
    )
    activities = scan_result.get("Items", [])
    # Handle DynamoDB pagination in case of large result sets
    while "LastEvaluatedKey" in scan_result:
        scan_result = table.scan(
            ExclusiveStartKey=scan_result["LastEvaluatedKey"],
            FilterExpression="athlete_id = :aid AND start_date >= :cutoff",
            ExpressionAttributeValues={
                ":aid":    ATHLETE_ID,
                ":cutoff": cutoff_str,
            },
            ProjectionExpression="activity_id, #t, strava_id, start_date",
            ExpressionAttributeNames={"#t": "type"},
        )
        activities.extend(scan_result.get("Items", []))

    logger.info(f"sync_streams_14d: found {len(activities)} activities since {cutoff_str}")

    results = {"written": 0, "errors": 0, "skipped": 0}

    # WP9: one batch call for meta + laps across the whole window
    # (was one activity/{id}?intervals=true call PER activity)
    all_ids = []
    for act in activities:
        rid = str(act.get("activity_id", ""))
        all_ids.append(rid if rid.startswith("i") else f"i{rid}")
    details_by_id = _fetch_activity_details_batch(all_ids, api_key)

    for act in activities:
        raw_id    = str(act.get("activity_id", ""))
        strava_id = act.get("strava_id")
        sport     = act.get("type", "")

        # Intervals activity IDs are stored as numeric strings in DynamoDB
        # — prefix with 'i' for all API calls and S3 key
        activity_id = raw_id if raw_id.startswith("i") else f"i{raw_id}"

        logger.info(f"Processing {activity_id} ({sport})")

        try:
            # 1. Streams from Intervals.icu
            streams = _fetch_stream_data(activity_id, api_key)
            if not streams:
                logger.warning(f"No stream data returned for {activity_id} — skipping")
                results["skipped"] += 1
                continue

            # 2. Qualifying segments + GPS polyline + kudos from Strava (single API call)
            segments = []
            strava_latlng = []
            kudos_count = 0
            if strava_id:
                segments, strava_latlng, kudos_count = _fetch_strava_activity_data(
                    str(strava_id), access_token
                )

            # Replace Intervals latlng stream (latitude-only) with Strava polyline
            # Strava map.polyline provides proper [lat, lng] pairs.
            # Intervals.icu latlng stream only contains latitudes — confirmed via API.
            if strava_latlng:
                streams["latlng"] = strava_latlng
                logger.info(
                    f"{activity_id}: replaced Intervals latlng with "
                    f"{len(strava_latlng)} Strava GPS pairs"
                )
            elif "latlng" in streams:
                # No Strava polyline — remove broken Intervals latlng
                # (latitudes-only data would render as straight lines)
                del streams["latlng"]
                logger.info(f"{activity_id}: removed Intervals latlng (no Strava polyline available)")

            # 4. Lap splits + full activity metrics — from the batch fetch (WP9).
            #    Fall back to the per-activity call if the batch missed this id
            #    or returned a stub (Strava-sourced activities per API spec).
            raw_detail = details_by_id.get(activity_id)
            if raw_detail and raw_detail.get("start_date_local"):
                laps, activity_meta = _build_laps_and_meta(raw_detail)
            else:
                if raw_detail is not None:
                    logger.info(f"{activity_id}: batch returned a stub — using per-activity fallback")
                laps, activity_meta = _fetch_laps(activity_id, api_key)

            # 5. Assemble payload and write to S3
            #    Top-level shape preserved (activity_id, sport_type, kudos_count,
            #    icu_ftp, athlete_max_hr, streams, laps, segments) for backwards
            #    compatibility; all additional Intervals fields are flattened in
            #    from activity_meta.
            payload = {
                # ── Identity ──────────────────────────────────────────────────
                "activity_id":      activity_id,
                "synced_at":        datetime.now(timezone.utc).isoformat(),
                "sport_type":       sport,
                "strava_id":        str(strava_id) if strava_id else None,
                # ── All Intervals pre-calculated fields (see _fetch_laps) ─────
                **activity_meta,
                # ── Strava kudos + streams + laps + segments ──────────────────
                "kudos_count":      kudos_count,
                "streams":          streams,
                "laps":             laps,
                "segments":         segments,
            }

            s3_client.put_object(
                Bucket=FRONTEND_BUCKET,
                Key=f"data/streams/{activity_id}.json",
                Body=json.dumps(payload),
                ContentType="application/json",
                # Without this, CloudFront holds rewritten stream files under the
                # distribution default TTL — new activity IDs were unaffected,
                # but refreshed files could serve stale (found 2026-07-16).
                CacheControl="public, max-age=300",
            )
            logger.info(
                f"Wrote data/streams/{activity_id}.json — "
                f"kudos={kudos_count}, laps={len(laps)}, segments={len(segments)}"
            )
            results["written"] += 1

        except Exception as e:
            logger.error(f"Stream sync failed for {activity_id}: {e}")
            results["errors"] += 1

    logger.info(f"sync_streams_14d complete: {json.dumps(results)}")
    return results


# ── Handler ───────────────────────────────────────────────────────────────────



def fetch_race_events(api_key: str, today: datetime) -> list:
    """
    Races for the next year. The main fetch covers 21 days, so a goal race
    months away would otherwise never reach the site. A failure here is logged
    and returns nothing, so it cannot stop the 21-day calendar being written.
    """
    try:
        races = intervals_get(
            f"athlete/{ATHLETE_ID}/events",
            api_key,
            {
                "oldest": today.strftime("%Y-%m-%d"),
                "newest": (today + timedelta(days=365)).strftime("%Y-%m-%d"),
                "category": "RACE_A,RACE_B,RACE_C",
            },
        )
    except Exception as e:
        logger.error(f"Failed to fetch races: {e}")
        return []
    return [r for r in races or [] if str(r.get("category", "")).startswith("RACE")]


def merge_events(events: list, races: list) -> list:
    """Combine the two fetches, once per event, in date order."""
    by_id = {e.get("id"): e for e in [*races, *events]}
    return sorted(by_id.values(), key=lambda e: e.get("start_date_local") or "")


def sync_upcoming_events(api_key: str) -> dict:
    """
    Fetch upcoming calendar events from Intervals.icu and write to S3.
    Fetches everything from today to 21 days ahead, plus races for a year.
    Includes workouts, races, notes — anything on the athlete's calendar.
    
    Returns: {"count": N, "date_range": "YYYY-MM-DD to YYYY-MM-DD"}
    """
    logger.info("=== Syncing Upcoming Calendar Events ===")
    
    # Date range: today to 21 days ahead
    today = datetime.now(timezone.utc)
    oldest = today.strftime('%Y-%m-%d')
    newest = (today + timedelta(days=21)).strftime('%Y-%m-%d')
    
    logger.info(f"Fetching events from {oldest} to {newest}")
    
    # Call Intervals.icu events API
    url = f"{INTERVALS_BASE_URL}/athlete/{ATHLETE_ID}/events?oldest={oldest}&newest={newest}"
    req = urllib.request.Request(url)
    auth_str = f"API_KEY:{api_key}"
    b64 = base64.b64encode(auth_str.encode()).decode()
    req.add_header("Authorization", f"Basic {b64}")
    req.add_header("User-Agent", "FitnessDashboard/2.0 (AWS Lambda Data Collector)")
    
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            events = json.loads(resp.read().decode())
            events = merge_events(events, fetch_race_events(api_key, today))
            logger.info(f"Got {len(events)} calendar events")
            
            # Write to S3
            if not FRONTEND_BUCKET:
                logger.warning("FRONTEND_BUCKET not set, skipping S3 write")
                return {"count": len(events), "date_range": f"{oldest} to {newest}", "s3_write": False}
            
            s3_client.put_object(
                Bucket=FRONTEND_BUCKET,
                Key="data/upcoming_events.json",
                Body=json.dumps(events, indent=2),
                CacheControl="no-cache",  # see write_dashboard_json
                ContentType="application/json"
            )
            logger.info(f"Wrote {len(events)} events to S3: data/upcoming_events.json")
            
            return {
                "count": len(events),
                "date_range": f"{oldest} to {newest}",
                "s3_write": True
            }
    
    except urllib.error.HTTPError as e:
        error_body = e.read().decode() if e.fp else ""
        logger.error(f"HTTP {e.code} fetching events: {error_body}")
        raise
    except Exception as e:
        logger.error(f"Failed to fetch upcoming events: {e}")
        raise


# ── WP2: Aggregated static dashboard.json ─────────────────────────────────────

class _DashboardDecimalEncoder(json.JSONEncoder):
    """DynamoDB returns Decimal; JSON doesn't support it.
    Mirrors the query Lambda's DecimalEncoder exactly so dashboard.json
    payloads are byte-shape-identical to the API responses."""
    def default(self, obj):
        if isinstance(obj, Decimal):
            return int(obj) if obj % 1 == 0 else float(obj)
        return super().default(obj)


def _dash_days_ago(n: int) -> str:
    return (datetime.now(timezone.utc) - timedelta(days=n)).strftime("%Y-%m-%d")


def _dash_paginate_query(table, **kwargs) -> list:
    """Exhaust DynamoDB pagination — mirrors query Lambda's paginate_query."""
    items = []
    while True:
        resp = table.query(**kwargs)
        items.extend(resp.get("Items", []))
        last = resp.get("LastEvaluatedKey")
        if not last:
            break
        kwargs["ExclusiveStartKey"] = last
    return items


def write_dashboard_json() -> dict:
    """
    WP2: Write one aggregated data/dashboard.json to S3 at the end of each run.

    Each top-level key holds the SAME payload shape the corresponding API
    Gateway endpoint returns today, sourced by replicating the query Lambda's
    DynamoDB queries (never table.scan, never the public API URL, never
    re-derived from Intervals). The frontend loads this single static file
    instead of making 8 API calls per page view; the API endpoints remain
    live as the fallback path.

    activities window is 400 days (NOT the API default of 90) because
    running.html and rowing.html call DATA.loadAll({activityDays: 400});
    the frontend filters the list down to the window each page requests.
    """
    if not FRONTEND_BUCKET:
        logger.warning("FRONTEND_BUCKET not set — dashboard.json not written")
        return {"error": "FRONTEND_BUCKET not set"}

    activities_table = dynamodb.Table(ACTIVITIES_TABLE)
    wellness_table = dynamodb.Table(WELLNESS_TABLE)
    curves_table = dynamodb.Table(CURVES_TABLE)
    now = datetime.now(timezone.utc)
    today = now.strftime("%Y-%m-%d")

    # /activities — 400 days, newest first (see docstring re: window size)
    act_since = _dash_days_ago(400)
    act_items = _dash_paginate_query(
        activities_table,
        IndexName="athlete_id-start_date-index",
        KeyConditionExpression=(
            Key("athlete_id").eq(ATHLETE_ID) & Key("start_date").gte(act_since)
        ),
        ScanIndexForward=False,  # newest first
    )
    activities = {"activities": act_items, "count": len(act_items), "since": act_since}

    # /wellness — 180 days, chronological (matches loadAll's days=180)
    well_from = _dash_days_ago(180)
    well_items = _dash_paginate_query(
        wellness_table,
        KeyConditionExpression=(
            Key("athlete_id").eq(ATHLETE_ID) & Key("date").between(well_from, today)
        ),
        ScanIndexForward=True,
    )
    wellness = {"wellness": well_items, "count": len(well_items),
                "from": well_from, "to": today}

    # /weekly-tss — 52 weeks (matches loadAll's weeks=52)
    tss_since = _dash_days_ago(52 * 7)
    tss_items = _dash_paginate_query(
        activities_table,
        IndexName="athlete_id-start_date-index",
        KeyConditionExpression=(
            Key("athlete_id").eq(ATHLETE_ID) & Key("start_date").gte(tss_since)
        ),
        ScanIndexForward=True,
        ProjectionExpression="start_date, #sport_type, icu_training_load",
        ExpressionAttributeNames={"#sport_type": "type"},
    )
    buckets = {}
    for item in tss_items:
        date_str = item.get("start_date", "")[:10]
        if not date_str:
            continue
        try:
            d = datetime.strptime(date_str, "%Y-%m-%d")
        except ValueError:
            continue
        week_start = (d - timedelta(days=d.weekday())).strftime("%Y-%m-%d")
        sport = item.get("type", "Other")
        tss = float(item.get("icu_training_load") or 0)
        if week_start not in buckets:
            buckets[week_start] = {}
        buckets[week_start][sport] = buckets[week_start].get(sport, 0) + tss
    weekly_tss = {
        "weekly_tss": [
            {"week": k, "sports": v, "total": sum(v.values())}
            for k, v in sorted(buckets.items())
        ],
        "since": tss_since,
    }

    # /ytd — current year, aggregated by sport
    year = str(now.year)
    ytd_items = _dash_paginate_query(
        activities_table,
        IndexName="athlete_id-start_date-index",
        KeyConditionExpression=(
            Key("athlete_id").eq(ATHLETE_ID) &
            Key("start_date").between(f"{year}-01-01", f"{year}-12-31")
        ),
        ScanIndexForward=True,
        ProjectionExpression=(
            "start_date, #sport_type, icu_training_load, moving_time, distance, total_elevation_gain"
        ),
        ExpressionAttributeNames={"#sport_type": "type"},
    )
    totals = {}
    for item in ytd_items:
        sport = item.get("type", "Other")
        if sport not in totals:
            totals[sport] = {"count": 0, "tss": 0.0, "moving_time_s": 0,
                             "distance_m": 0.0, "elevation_m": 0.0}
        totals[sport]["count"] += 1
        totals[sport]["tss"] += float(item.get("icu_training_load") or 0)
        totals[sport]["moving_time_s"] += int(item.get("moving_time") or 0)
        totals[sport]["distance_m"] += float(item.get("distance") or 0)
        totals[sport]["elevation_m"] += float(item.get("total_elevation_gain") or 0)
    ytd = {"ytd": totals, "year": year, "activity_count": len(ytd_items)}

    # /athlete — static profile record + last 7 days wellness trend
    profile_resp = wellness_table.get_item(
        Key={"athlete_id": ATHLETE_ID, "date": "athlete_profile"}
    )
    profile = profile_resp.get("Item")
    if not profile:
        raise RuntimeError("Athlete profile not found in wellness table")
    recent = _dash_paginate_query(
        wellness_table,
        KeyConditionExpression=(
            Key("athlete_id").eq(ATHLETE_ID) & Key("date").gte(_dash_days_ago(7))
        ),
        ScanIndexForward=False,
    )
    recent = [w for w in recent if w.get("date") != "athlete_profile"]
    athlete = {"athlete_id": ATHLETE_ID, "profile": profile, "recent_wellness": recent}

    # /power-curve, /pace-curve, /hr-curve — latest item of each type,
    # raw item as the payload (the API's ok(items[0]) makes the body the item)
    def latest_curve(curve_type: str, required: bool = True):
        resp = curves_table.query(
            KeyConditionExpression=(
                Key("athlete_id").eq(ATHLETE_ID) &
                Key("curve_type_date").begins_with(f"{curve_type}#")
            ),
            ScanIndexForward=False,
            Limit=1,
        )
        items = resp.get("Items", [])
        if not items:
            if not required:
                return None
            raise RuntimeError(f"No {curve_type} curve data found")
        return items[0]

    peaks = latest_curve("ride-peaks", required=False)

    payload = {
        "generated_at": now.isoformat(),
        "activities": activities,
        "wellness": wellness,
        "weekly_tss": weekly_tss,
        "ytd": ytd,
        "athlete": athlete,
        "power_curve": latest_curve("power"),
        "pace_curve": latest_curve("pace"),
        "hr_curve": latest_curve("hr"),
        "ride_peaks": {"secs": peaks["secs"], "watts": peaks["watts"]} if peaks else None,
    }

    body = json.dumps(payload, cls=_DashboardDecimalEncoder)
    s3_client.put_object(
        Bucket=FRONTEND_BUCKET,
        Key="data/dashboard.json",
        Body=body,
        ContentType="application/json",
        # The edge checks for a new copy each time, so a sync shows straight away.
        # An unchanged file is not sent again.
        CacheControl="no-cache",
    )
    logger.info(
        f"Wrote data/dashboard.json to s3://{FRONTEND_BUCKET} "
        f"({len(body)} bytes, {len(act_items)} activities, {len(well_items)} wellness)"
    )
    return {"bytes": len(body), "activities": len(act_items), "wellness": len(well_items)}


def handler(event, context):
    """
    Main Lambda handler.
    Triggered by EventBridge schedule (06:00 UTC daily).

    Supported event payloads:
      {}                          — normal daily sync (all functions)
      {"backfill_days": 1095}     — backfill activities (3-year)
      {"refresh_streams": true}   — re-fetch all 14d streams + kudos only
                                    (used by ops dashboard Refresh button)
    """
    logger.info(f"Data collector triggered. Event: {json.dumps(event)}")

    # ── refresh_streams: standalone stream re-fetch, skip routine sync ─────────
    if event.get("refresh_streams"):
        logger.info("refresh_streams mode: re-fetching all 14d activity streams")
        try:
            api_key = get_intervals_api_key()
            strava_creds = get_strava_creds()
            access_token = strava_get_access_token(strava_creds)
            result = sync_streams_14d(api_key, access_token)
            logger.info(f"refresh_streams complete: {json.dumps(result)}")
            return {"statusCode": 200, "body": json.dumps({"refresh_streams": result})}
        except Exception as e:
            logger.error(f"refresh_streams failed: {e}")
            return {"statusCode": 500, "body": json.dumps({"error": str(e)})}

    # ── Normal daily sync ─────────────────────────────────────────────────────
    try:
        api_key = get_intervals_api_key()
        logger.info("Successfully retrieved API key from Secrets Manager")
    except Exception as e:
        logger.error(f"Failed to retrieve API key: {e}")
        raise

    results = {}

    # Default 400 days keeps the 1-year heatmap and all-time rowing/running PBs populated.
    # Pass {"backfill_days": 1095} for a 3-year backfill.
    backfill_days = int(event.get("backfill_days", 400))
    if backfill_days != 400:
        logger.info(f"Backfill mode: fetching {backfill_days} days of activities")

    try:
        results["activities"] = sync_activities(api_key, days=backfill_days)
    except Exception as e:
        logger.error(f"Activities sync failed: {e}")
        results["activities_error"] = str(e)

    try:
        results["wellness"] = sync_wellness(api_key)
    except Exception as e:
        logger.error(f"Wellness sync failed: {e}")
        results["wellness_error"] = str(e)

    try:
        results["curves"] = sync_all_curves(api_key)
    except Exception as e:
        logger.error(f"Curves sync failed: {e}")
        results["curves_error"] = str(e)

    try:
        results["ride_peaks"] = sync_ride_peaks(api_key)
    except Exception as e:
        logger.error(f"Ride peaks sync failed: {e}")
        results["ride_peaks_error"] = str(e)

    try:
        sync_athlete(api_key)
        results["athlete"] = "ok"
    except Exception as e:
        logger.error(f"Athlete sync failed: {e}")
        results["athlete_error"] = str(e)

    # ── Strava segments (PR / top-3) ──────────────────────────────────────────
    try:
        strava_creds = get_strava_creds()
        access_token = strava_get_access_token(strava_creds)

        # Load activities from DynamoDB to find strava_id candidates
        table = dynamodb.Table(ACTIVITIES_TABLE)
        scan_result = table.scan(
            FilterExpression="attribute_exists(strava_id)",
            ProjectionExpression="strava_id, #t, #n, start_date",
            ExpressionAttributeNames={"#t": "type", "#n": "name"},
        )
        ddb_activities = [
            {
                "strava_id": item["strava_id"],
                "type":      item.get("type", ""),
                "name":      item.get("name", ""),
                "date":      item.get("start_date", ""),
            }
            for item in scan_result.get("Items", [])
            if item.get("strava_id")
        ]
        # Sort newest first so we check the most recent activities first
        ddb_activities.sort(key=lambda a: a["date"], reverse=True)

        seg_result = sync_segments(ddb_activities, access_token)
        results["segments"] = {
            "cycling": len(seg_result["cycling"]),
            "running": len(seg_result["running"]),
        }
    except Exception as e:
        logger.error(f"Segments sync failed: {e}")
        results["segments_error"] = str(e)

    # ── Phase 8: Activity streams (14-day proactive sync) ─────────────────────
    try:
        # Strava access token already obtained above for segments — reuse it.
        # If segments block failed, get a fresh token here.
        if "segments_error" in results:
            strava_creds = get_strava_creds()
            access_token = strava_get_access_token(strava_creds)
        stream_result = sync_streams_14d(api_key, access_token)
        results["streams"] = stream_result
    except Exception as e:
        logger.error(f"Streams sync failed: {e}")
        results["streams_error"] = str(e)

    # ── Upcoming Events Sync (today + 14 days) ───────────────────────────────
    try:
        events_result = sync_upcoming_events(api_key)
        results["upcoming_events"] = events_result
    except Exception as e:
        logger.error(f"Upcoming events sync failed: {e}")
        results["upcoming_events_error"] = str(e)

    # ── WP2: Aggregated static dashboard.json (must run LAST) ─────────────────
    try:
        results["dashboard_json"] = write_dashboard_json()
    except Exception as e:
        logger.error(f"dashboard.json write failed: {e}")
        results["dashboard_json_error"] = str(e)

    logger.info(f"Sync complete: {json.dumps(results)}")
    return {"statusCode": 200, "body": json.dumps(results)}
