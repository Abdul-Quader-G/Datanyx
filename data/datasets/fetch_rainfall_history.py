#!/usr/bin/env python3
"""Fetch daily rainfall history (2021-01-01 to 2026-11-27) for five points inside the Hyderabad grid.

WHY: the IMD file you downloaded only covers 19 Aug to 27 Nov 2026, so it cannot be used to relate
rainfall to water levels over 2021-2025. This fills that gap.

SOURCE: Open-Meteo historical archive (ERA5-based reanalysis, free, no key). It is a model product,
not IMD station data, so label it that way on screen. NOTE: this script was written without being run
(the build sandbox cannot reach the internet); if the API shape has changed, the error message will say.

Run:  python fetch_rainfall_history.py   ->  writes rainfall_history_region.csv
"""
import csv
import json
import urllib.parse
import urllib.request

POINTS = {
    "Gachibowli": (17.44, 78.36),
    "Central": (17.38, 78.48),
    "Malkajgiri": (17.50, 78.55),
    "Rajendranagar": (17.33, 78.42),
    "Kukatpally": (17.48, 78.40),
}
START, END = "2021-01-01", "2026-11-27"

rows = []
for name, (lat, lon) in POINTS.items():
    q = urllib.parse.urlencode({"latitude": lat, "longitude": lon, "start_date": START, "end_date": END,
                                "daily": "precipitation_sum", "timezone": "Asia/Kolkata"})
    url = f"https://archive-api.open-meteo.com/v1/archive?{q}"
    with urllib.request.urlopen(url, timeout=60) as r:
        data = json.load(r)
    for d, p in zip(data["daily"]["time"], data["daily"]["precipitation_sum"]):
        rows.append((d, name, lat, lon, p))
    print(f"{name}: {len(data['daily']['time'])} days")

with open("rainfall_history_region.csv", "w", newline="") as f:
    w = csv.writer(f)
    w.writerow(["date", "point", "lat", "lon", "precip_mm"])
    w.writerows(rows)
print("wrote rainfall_history_region.csv")
