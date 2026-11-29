"""Hex layer: H3 res-8 cells over the core grid. Each hex is an inverse-distance-weighted (power 2) blend of its 4
nearest stations within 5 km, done member by member so every percentile is a real ensemble percentile."""
import h3
import numpy as np

from pipeline import config as C

LOCALITIES = [
    ("Kondapur", 17.47, 78.357), ("Gachibowli", 17.4401, 78.3489), ("Madhapur", 17.4483, 78.3915), ("Nanakramguda", 17.4126, 78.346),
    ("Hitech City", 17.4435, 78.3772), ("Kukatpally", 17.4948, 78.3996), ("Miyapur", 17.4968, 78.3614), ("Serilingampally", 17.4875, 78.3205),
    ("Jubilee Hills", 17.4326, 78.4071), ("Banjara Hills", 17.4156, 78.4347), ("Golconda", 17.3833, 78.4011), ("Tolichowki", 17.399, 78.415),
    ("Manikonda", 17.404, 78.387), ("Mehdipatnam", 17.395, 78.44), ("Attapur", 17.37, 78.43), ("Rajendranagar", 17.32, 78.4),
    ("Ameerpet", 17.4375, 78.4483), ("Begumpet", 17.4447, 78.4664), ("Moosapet", 17.47, 78.425), ("Secunderabad", 17.4399, 78.4983),
    ("Himayatnagar", 17.401, 78.487), ("Nallakunta", 17.396, 78.499), ("Charminar", 17.3616, 78.4747), ("Malkajgiri", 17.45, 78.53),
    ("Tarnaka", 17.427, 78.54), ("Uppal", 17.4058, 78.5591), ("Dilsukhnagar", 17.3688, 78.5247), ("LB Nagar", 17.3457, 78.5522),
    ("Saroornagar", 17.355, 78.53), ("Alwal", 17.505, 78.505), ("Kompally", 17.54, 78.486),
]
# The Water Board's tanker divisions (same names and centres as the frontend)
DIVISIONS = [
    ("Serilingampally", 17.475, 78.33, True), ("Gachibowli–Madhapur", 17.44, 78.375, True), ("Kukatpally", 17.495, 78.395, True),
    ("Jubilee Hills", 17.425, 78.415, True), ("Banjara Hills", 17.405, 78.445, False), ("Secunderabad", 17.455, 78.5, False),
    ("Uppal", 17.41, 78.555, False), ("LB Nagar", 17.35, 78.54, False), ("Charminar", 17.36, 78.47, False), ("Mehdipatnam", 17.38, 78.425, False),
]
KONDAPUR = (17.47, 78.357)


def haversine_km(lat1, lon1, lat2, lon2):
    lat1, lon1, lat2, lon2 = map(np.radians, (lat1, lon1, lat2, lon2))
    a = np.sin((lat2 - lat1) / 2) ** 2 + np.cos(lat1) * np.cos(lat2) * np.sin((lon2 - lon1) / 2) ** 2
    return 6371.0 * 2 * np.arcsin(np.sqrt(a))


def core_cells():
    (la0, la1), (lo0, lo1) = C.CORE_LAT, C.CORE_LON
    poly = h3.LatLngPoly([(la0, lo0), (la0, lo1), (la1, lo1), (la1, lo0)])
    cells = sorted(h3.polygon_to_cells(poly, C.H3_RES))
    centres = np.array([h3.cell_to_latlng(c) for c in cells])
    return cells, centres


def nearest_name(lat, lon, items):
    d = [haversine_km(lat, lon, it[1], it[2]) for it in items]
    return items[int(np.argmin(d))]


def idw_weights(centres: np.ndarray, st_lat: np.ndarray, st_lon: np.ndarray):
    """[H, S] weight matrix (rows sum to 1), the nearest-station distance and the stations used per hex."""
    D = haversine_km(centres[:, 0:1], centres[:, 1:2], st_lat[None, :], st_lon[None, :])
    W = np.zeros_like(D)
    used = []
    for i in range(len(centres)):
        order = np.argsort(D[i])
        near = [j for j in order[: C.IDW_K] if D[i, j] <= C.IDW_RADIUS_KM]
        if not near:              # no station within 5 km: fall back to the single nearest (confidence will be low)
            near = [order[0]]
        w = 1.0 / np.maximum(D[i, near], 0.05) ** C.IDW_POWER
        W[i, near] = w / w.sum()
        used.append(near)
    return W, D.min(axis=1), used
