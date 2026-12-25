# Downloads the outlines of the houses round the map, up to 1.1 km beyond its edge, into data/raw/beyond.json for tools/beyond.mjs, and of those just inside the edge of the centre into
# data/raw/rim.json for tools/rim.mjs: the map was made without them. From Overture Maps (ODbL, like OpenStreetMap; some of them Microsoft found).
#   pip install pyarrow && python tools/fetch-beyond.py        a minute
import json, math, struct
from pathlib import Path
from overture import rows

LAT0, LON0 = 37.9755, 23.7348 # the same place and scale as in geo.mjs
phi = math.radians(LAT0)
M_LAT = 111132.92 - 559.82 * math.cos(2 * phi) + 1.175 * math.cos(4 * phi)
M_LON = 111412.84 * math.cos(phi) - 93.5 * math.cos(3 * phi)
SHEETS = (-4500, -6750, 5250, 3250), (-10750, 750, 5250, 14250) # west, north, east, south in metres: CENTRE and SOUTH in geo.mjs
RING = 1100
RIM = 260 # how far inside the centre's western, northern and eastern edges some are missing
OUT = Path(__file__).parent.parent / 'data/raw'

def outlines(wkb):
    """The outer ring of each polygon in it, in metres: x and z in turn."""
    at, order, out = 0, '<', []
    def number(form): nonlocal at; v = struct.unpack_from(order + form, wkb, at); at += struct.calcsize(form); return v
    def shape():
        nonlocal at, order
        order = '<' if wkb[at] else '>'; at += 1
        kind = number('I')[0]
        if kind == 6:
            for _ in range(number('I')[0]): shape()
        elif kind == 3:
            for ring in range(number('I')[0]):
                p = number(f'{2 * number("I")[0]}d')
                if not ring: out.append([round(v, 1) for x, y in zip(p[:-2:2], p[1:-2:2]) for v in ((x - LON0) * M_LON, (LAT0 - y) * M_LAT)])
    shape()
    return out

def middle(ring): return sum(ring[::2]) / len(ring[::2]), sum(ring[1::2]) / len(ring[1::2])
def beyond(ring):
    """Outside the map, but not far."""
    x, z = middle(ring)
    return 0 < min(math.hypot(max(w - x, 0, x - e), max(n - z, 0, z - s)) for w, n, e, s in SHEETS) < RING
def inside(ring):
    """In the centre, at its edge."""
    (x, z), (w, n, e, s) = middle(ring), SHEETS[0]
    return min(x - w, e - x, z - n) >= 0 and z <= s and min(x - w, e - x, z - n) < RIM

(cw, cn, ce, cs), (sw, sn, se, ss) = SHEETS
strips = [(cw - RING, cn - RING, ce + RING, cn), (cw - RING, cn, cw, sn), (sw - RING, sn - RING, cw, sn), (ce, cn, ce + RING, ss + RING), (sw - RING, sn, sw, ss + RING), (sw, ss, se, ss + RING)]
def gather(strips, wanted, name):
    found = {}
    for w, n, e, s in strips:
        for r in rows('buildings', 'building', (LON0 + w / M_LON, LAT0 - s / M_LAT, LON0 + e / M_LON, LAT0 - n / M_LAT), ['id', 'geometry', 'height', 'num_floors']):
            for k, ring in enumerate(outlines(r['geometry'])):
                if wanted(ring): found[f'{r["id"]}/{k}'] = [r['height'] or 0, r['num_floors'] or 0, ring]
        print(len(found), 'houses', flush=True)
    (OUT / name).write_text(json.dumps([found[k] for k in sorted(found)], separators=(',', ':')))
OUT.mkdir(parents=True, exist_ok=True)
gather([(cw, cn, ce, cn + RIM), (cw, cn, cw + RIM, cs), (ce - RIM, cn, ce, cs)], inside, 'rim.json')
gather(strips, beyond, 'beyond.json')
