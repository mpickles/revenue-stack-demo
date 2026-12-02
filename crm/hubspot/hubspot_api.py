"""Small HubSpot REST helper for the Build 0 nurture scripts.

Standard library only. Reads the key from the environment or a .env file in
the repo root or this folder (.env is ignored by git). The key is never
printed or logged.

    HUBSPOT_ADMIN_KEY=   a service key from the Roadwren developer test account
    NURTURE_INBOX=       your own address, a user of that test account

The site uses its own, smaller key (HUBSPOT_TOKEN in Vercel). Keep them apart.
"""

import json
import os
import time
import urllib.error
import urllib.request
from pathlib import Path

BASE = "https://api.hubapi.com"
HERE = Path(__file__).resolve().parent
ENV_FILES = [HERE.parent.parent / ".env", HERE / ".env"]


def parse_env(text):
    """Turn the text of a .env file into a dict. Skips blanks and comments."""
    values = {}
    for line in text.splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        name, value = line.split("=", 1)
        values[name.strip()] = value.strip().strip('"').strip("'")
    return values


def setting(name, environ=None, env_files=None):
    """Environment variable wins, then the first .env file that has it."""
    environ = os.environ if environ is None else environ
    if environ.get(name):
        return environ[name]
    for path in ENV_FILES if env_files is None else env_files:
        if path.exists():
            value = parse_env(path.read_text(encoding="utf-8")).get(name)
            if value:
                return value
    return ""


class HubSpotError(Exception):
    def __init__(self, status, message):
        super().__init__(f"HubSpot answered {status}: {message}")
        self.status = status


class Client:
    def __init__(self, key):
        if not key:
            raise SystemExit("HUBSPOT_ADMIN_KEY is not set. See the top of crm/hubspot/hubspot_api.py.")
        self.key = key

    def call(self, method, path, body=None, tries=4):
        data = None if body is None else json.dumps(body).encode("utf-8")
        for attempt in range(tries):
            req = urllib.request.Request(BASE + path, data=data, method=method)
            req.add_header("Authorization", "Bearer " + self.key)
            req.add_header("Content-Type", "application/json")
            try:
                with urllib.request.urlopen(req, timeout=30) as res:
                    raw = res.read().decode("utf-8")
                    return json.loads(raw) if raw else {}
            except urllib.error.HTTPError as err:
                if err.code == 429 and attempt < tries - 1:
                    time.sleep(2 ** attempt)
                    continue
                try:
                    message = json.loads(err.read().decode("utf-8")).get("message", "")
                except ValueError:
                    message = ""
                raise HubSpotError(err.code, message) from None
        raise HubSpotError(429, "still rate limited after retries")

    def get(self, path):
        return self.call("GET", path)

    def post(self, path, body):
        return self.call("POST", path, body)

    def patch(self, path, body):
        return self.call("PATCH", path, body)
