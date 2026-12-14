#!/usr/bin/env python3
"""Download and spatially filter the source datasets for the map."""

import json
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from shapely.geometry import box, shape


ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
BOUNDARY_API = "https://www.geoboundaries.org/api/current/gbOpen/MMR/ADM0/"
GEM_REVISION = "56816508ad92fd6846dad1163b1c8c01376a2cd1"
GEM_URL = (
    "https://raw.githubusercontent.com/GEMScienceTools/gem-global-active-faults/"
    f"{GEM_REVISION}/geojson/gem_active_faults.geojson"
)
USGS = "https://earthquake.usgs.gov/fdsnws/event/1/"
START = "2025-03-28T00:00:00Z"
REGION = {"minlatitude": 9.5, "maxlatitude": 28.55, "minlongitude": 92.0, "maxlongitude": 101.5}


def fetch_json(url):
    request = Request(url, headers={"User-Agent": "MyanmarEarthquakeMap/1.0"})
    with urlopen(request, timeout=180) as response:
        return json.load(response)


def write_json(name, value):
    with (DATA / name).open("w", encoding="utf-8", newline="\n") as output:
        json.dump(value, output, ensure_ascii=False, allow_nan=False, separators=(",", ":"))
        output.write("\n")


def main():
    DATA.mkdir(exist_ok=True)
    end = datetime.now(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")
    boundary_metadata = fetch_json(BOUNDARY_API)
    boundary = fetch_json(boundary_metadata["gjDownloadURL"])
    region = box(REGION["minlongitude"], REGION["minlatitude"], REGION["maxlongitude"], REGION["maxlatitude"])
    country = shape(boundary["features"][0]["geometry"])
    if not region.covers(country):
        raise ValueError("The region no longer covers the full Myanmar boundary")
    params = {
        "format": "geojson",
        "starttime": START,
        "endtime": end,
        **REGION,
        "eventtype": "earthquake",
        "orderby": "time-asc",
        "limit": 1000,
    }
    count_url = USGS + "count?" + urlencode({k: v for k, v in params.items() if k not in ("format", "orderby", "limit")})
    request = Request(count_url, headers={"User-Agent": "MyanmarEarthquakeMap/1.0"})
    with urlopen(request, timeout=180) as response:
        expected = int(response.read())
    events = []
    all_ids = set()
    query_urls = []
    for offset in range(1, expected + 1, 1000):
        url = USGS + "query?" + urlencode({**params, "offset": offset})
        query_urls.append(url)
        page = fetch_json(url)
        for feature in page["features"]:
            if feature["id"] in all_ids:
                raise ValueError(f"Duplicate USGS event: {feature['id']}")
            all_ids.add(feature["id"])
            events.append(feature)
    if len(all_ids) != expected:
        raise ValueError(f"USGS count changed while downloading: expected {expected}, got {len(all_ids)}")

    faults_source = fetch_json(GEM_URL)
    faults = []
    for feature in faults_source["features"]:
        if not feature.get("geometry"):
            continue
        if region.intersects(shape(feature["geometry"])):
            faults.append(feature)

    write_json("myanmar-boundary.geojson", boundary)
    write_json("earthquakes.geojson", {"type": "FeatureCollection", "features": events})
    write_json("active-faults.geojson", {"type": "FeatureCollection", "features": faults})
    write_json("metadata.json", {
        "generated_utc": end,
        "start_utc": START,
        "end_utc": end,
        "earthquake_count": len(events),
        "fault_count": len(faults),
        "region": REGION,
        "usgs_count_url": count_url,
        "usgs_query_urls": query_urls,
        "gem_url": GEM_URL,
        "gem_revision": GEM_REVISION,
        "boundary_metadata_url": BOUNDARY_API,
        "boundary_url": boundary_metadata["gjDownloadURL"],
        "boundary_id": boundary_metadata["boundaryID"],
        "boundary_license": boundary_metadata["boundaryLicense"],
    })
    print(f"Saved {len(events)} earthquakes and {len(faults)} complete fault features; snapshot ends {end}.")


if __name__ == "__main__":
    main()
