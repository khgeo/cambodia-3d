"""Moves and, where needed, shrinks each pagoda in data/places.json so that no temple stands on a street or a mapped building.
Run after bake.py, from the repository root:  python3 phnom-penh/tools/fit_wats.py   (needs shapely)"""
import json, math
from shapely.geometry import Polygon, LineString, box
from shapely import affinity
from shapely.strtree import STRtree
F = 'phnom-penh/data/places.json'; P = json.load(open(F)); R = json.load(open('phnom-penh/data/roads.json')); C = json.load(open('phnom-penh/data/city.json'))
W0 = {1:14,2:7,3:13,4:6.5,5:12,6:6.5,7:10.5,8:6,9:8.5,10:5.5,11:6.5,12:6.5,13:5,14:4.2,15:6}
def dec(a, s=0):
    o = []; x = z = 0
    for i in range(s, len(a), 2): x += a[i]; z += a[i+1]; o.append((x/10, z/10))
    return o
rd = [LineString(dec(r[5])).buffer((r[2]/10 if r[2] > 0 else W0[r[0]])/2 + (1.6 if r[0] <= 12 else .4)) for r in R['r'] if r[0] <= 15 and len(r[5]) > 3]; T = STRtree(rd)
bl = [Polygon(dec(b, 2)).buffer(0) for b in C['b']]; TB = STRtree(bl); moved = 0
for w in P['wats']:
    x0, z0 = w.get('x0', w['x']), w.get('z0', w['z']); w['x0'], w['z0'] = x0, z0; a, b = max(14, w['a']-4)+13, max(9, w['b']-4)+8; best = None
    def rect(x, z, k): return affinity.rotate(box(x-a*k/2, z-b*k/2, x+a*k/2, z+b*k/2), math.degrees(w['ang']), origin=(x, z))
    for k in (1, .92, .85, .78, .7, .62, .55, .48, .42):
        for r in range(0, 15, 2):
            for t in range(1 if r == 0 else 12):
                x, z = x0 + math.cos(t*math.pi/6)*r, z0 + math.sin(t*math.pi/6)*r; q = rect(x, z, k)
                if any(rd[i].intersects(q) for i in T.query(q)): continue
                s = sum(bl[i].intersection(q).area for i in TB.query(q)) + r*3 + (1-k)*160
                if best is None or s < best[0]: best = (s, x, z, k)
        if best and best[0] < 25: break
    if best is None: print('no room', w); best = (0, x0, z0, .42)
    w['x'], w['z'], w['k'] = round(best[1], 1), round(best[2], 1), best[3]; moved += (best[3] < 1 or (best[1], best[2]) != (x0, z0))
json.dump(P, open(F, 'w'), ensure_ascii=False, separators=(',', ':')); print(len(P['wats']), 'pagodas,', moved, 'moved or resized; smallest', min(w['k'] for w in P['wats']))
