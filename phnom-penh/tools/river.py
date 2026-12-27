"""The promenade between Sisowath Quay and the river: bank line, inner edge and width, from data/roads.json and land.json.
Run from the repository root:  python3 phnom-penh/tools/river.py   (needs shapely)"""
import json, math
from shapely.geometry import Polygon, LineString, Point
from shapely.ops import unary_union, substring
def dec(a):
    o = []; x = z = 0
    for i in range(0, len(a), 2): x += a[i]; z += a[i+1]; o.append((x/10, z/10))
    return o
R = json.load(open('phnom-penh/data/roads.json')); L = json.load(open('phnom-penh/data/land.json'))
roads = [(x[0], x[2]/10 if x[2] > 0 else {3: 13, 7: 10.5}.get(x[0], 8), LineString(dec(x[5])), x[4]) for x in R['r'] if x[0] <= 15 and len(x[5]) > 3]
quay = [r for r in roads if r[3] and R['names'][r[3]][0] == 'Sisowath Quay']
edge = unary_union([l.buffer(w/2 + (2.75 if c <= 10 else 1.4)) for c, w, l, n in roads if l.distance(unary_union([q[2] for q in quay])) < 90])
river = max((Polygon(dec(w[0])) for w in L['w']), key=lambda p: p.area).exterior
a, b = river.project(Point(150, -1650)), river.project(Point(1130, 20)); a, b = min(a, b), max(a, b)
bank = substring(river, a, b); other = river.length - bank.length
if bank.length > other: print('warning: long way round')
bank = bank.simplify(1.2); n = int(bank.length // 6); P = [bank.interpolate(i * bank.length / n) for i in range(n + 1)]
if P[0].y > P[-1].y: P.reverse()
P = [(p.x, p.y) for p in P]
for _ in range(3): P = [P[0]] + [((P[i-1][0] + 2*P[i][0] + P[i+1][0])/4, (P[i-1][1] + 2*P[i][1] + P[i+1][1])/4) for i in range(1, len(P)-1)] + [P[-1]]
W = []
for i, p in enumerate(P):
    q, r = P[max(0, i-2)], P[min(len(P)-1, i+2)]; dx, dz = r[0]-q[0], r[1]-q[1]; l = math.hypot(dx, dz); nx, nz = -dz/l, dx/l
    if nx > 0: nx, nz = -nx, -nz # the city is to the west
    ray = LineString([(p[0]+nx*2, p[1]+nz*2), (p[0]+nx*110, p[1]+nz*110)]); g = ray.intersection(edge); W.append(min(75, Point(p).distance(g) if not g.is_empty else 40))
for _ in range(2): W = [min(W[max(0, i-1):i+2])*.5 + sum(W[max(0, i-1):i+2])/len(W[max(0, i-1):i+2])*.5 for i in range(len(W))]
print(len(P), 'points', round(bank.length), 'm; width', round(min(W)), 'to', round(max(W)))
json.dump({'p': [[round(x, 1), round(z, 1), round(w - .2, 1)] for (x, z), w in zip(P, W)]}, open('phnom-penh/data/river.json', 'w'), separators=(',', ':'))
