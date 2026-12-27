"""Street surfaces with rounded kerbs, pavements and trimmed lane lines, from data/roads.json.
Run from the repository root:  python3 phnom-penh/tools/streets.py   (needs shapely)
Writes data/streets.bin: 400 m cells, each with asphalt and pavement outlines, plus lane intervals (gzip)."""
import json, math, struct, collections
import numpy as np, shapely
from shapely.geometry import LineString, box, Polygon, Point
from shapely.ops import unary_union
from shapely.strtree import STRtree
D = json.load(open('phnom-penh/data/roads.json')); W0 = {1:14,2:7,3:13,4:6.5,5:12,6:6.5,7:10.5,8:6,9:8.5,10:5.5,11:6.5,12:6.5,13:5,14:4.2,15:6,16:3.6,17:2.2,18:1.6,19:2.4}
CX, CZ, RAD = -300, -200, 4000
def dec(a):
    o = []; x = z = 0
    for i in range(0, len(a), 2): x += a[i]; z += a[i+1]; o.append((x/10, z/10))
    return o
R = []
for c, l, w, f, n, p, *h in D['r']:
    one = f & 1; W = w/10 if w > 0 else l*3.3 if l else max(6.5, W0[c]*.72) if one and c <= 10 else W0.get(c, 5); R.append(dict(c=c, w=max(1.4, min(22, W)), one=one, br=f & 2, n=n, p=dec(p)))
key = lambda p: (round(p[0]*5), round(p[1]*5)); node = collections.defaultdict(list)
for i, r in enumerate(R):
    for j, p in enumerate(r['p']): node[key(p)].append((i, j))
near = lambda r: any(math.hypot(p[0]-CX, p[1]-CZ) < RAD for p in r['p'])
core = [i for i, r in enumerate(R) if near(r) and not r['br'] and len(r['p']) > 1]
drive = [i for i in core if R[i]['c'] <= 15 and R[i]['c'] != 1 or (i in core and R[i]['c'] <= 2)]
LS = {i: LineString(R[i]['p']) for i in core}
print(len(core), 'streets')
asp = unary_union([LS[i].buffer(R[i]['w']/2, cap_style='round', join_style='round', quad_segs=4) for i in drive if R[i]['c'] <= 15])
print('union', shapely.get_num_coordinates(asp))
# closing rounds every inner corner into a kerb curve; small leftover islands are filled
J = []
for k, a in node.items():
    n = 0; w = 0
    for i, j in a:
        r = R[i]
        if r['c'] <= 15 and not r['br']: n += (j > 0) + (j < len(r['p'])-1); w = max(w, r['w'])
    if n >= 3 and math.hypot(k[0]/5-CX, k[1]/5-CZ) < RAD+300: J.append(Point(k[0]/5, k[1]/5).buffer(w*.5+7, quad_segs=3))
round_ = asp.buffer(4.2, quad_segs=4).buffer(-4.2, quad_segs=4).difference(asp); T_ = STRtree(J)
def bits(g):
    for q in getattr(g, 'geoms', [g]):
        if q.geom_type == 'Polygon' and q.area > .05:
            h = [J[t] for t in T_.query(q) if J[t].intersects(q)]
            if h: yield q if q.area < 40 else q.intersection(unary_union(h))
asp = unary_union([asp, *(g.buffer(.02) for g in bits(round_))])
fix = lambda g: [Polygon(q.exterior, [h for h in q.interiors if Polygon(h).area > 22]) for q in getattr(g, 'geoms', [g]) if q.geom_type == 'Polygon']
asp = unary_union(fix(asp)).simplify(.11); print('asphalt', shapely.get_num_coordinates(asp))
walkw = lambda r: 2.75 if r['c'] <= 10 else 1.4 if r['c'] <= 12 else 0
walk = unary_union([LS[i].buffer(R[i]['w']/2 + walkw(R[i]), quad_segs=4) for i in drive if walkw(R[i])]).buffer(1.6, quad_segs=3).buffer(-1.6, quad_segs=3)
walk = unary_union([walk, unary_union([LS[i].buffer(R[i]['w']/2, quad_segs=3) for i in core if R[i]['c'] >= 17])]).difference(asp.buffer(.001)).simplify(.11)
walk = unary_union([q for q in walk.geoms if q.area > 1.5])
# traffic islands and medians: a paved rim round a planted bed
CB = [Polygon(dec(b[2:])) for b in json.load(open('phnom-penh/data/city.json'))['b']]; TB = STRtree(CB); isl = []
for q in getattr(asp, 'geoms', [asp]):
    for h in q.interiors:
        g = Polygon(h)
        if 30 < g.area < 1500 and not any(CB[i].centroid.within(g) for i in TB.query(g)): isl.append(g)
beds = unary_union([g.buffer(-1.15) for g in isl]); beds = unary_union([g for g in getattr(beds, 'geoms', [beds]) if g.area > 10]).simplify(.1); rim = unary_union(isl).buffer(-.001)
walk = unary_union([walk, rim]).difference(beds); print('islands', len(isl)); print('pavement', shapely.get_num_coordinates(walk))
# ---- lane lines: only where the carriageway meets no other one ----
tree = STRtree([LS[i].buffer(R[i]['w']/2 - .1, cap_style='flat') for i in drive]); marks = []
arms = {}
for k, a in node.items():
    n = 0
    for i, j in a:
        if R[i]['c'] <= 14 and not R[i]['br']: n += (j > 0) + (j < len(R[i]['p'])-1)
    arms[k] = n
for i in core:
    r = R[i]
    if r['c'] > 12 or r['w'] < 5: continue
    L = LS[i]; full = L.length
    if full < 14: continue
    cut = []; B = L.buffer(r['w']/2 - .1, cap_style='flat'); mine = {key(r['p'][0]), key(r['p'][-1])}
    for q in tree.query(B):
        o = drive[q]
        if o == i: continue
        s = R[o]
        # an end-to-end continuation is not a junction
        sh = [k for k in (key(s['p'][0]), key(s['p'][-1])) if k in mine and arms.get(k, 0) <= 2]
        g = tree.geometries[q].buffer(.4).intersection(L.buffer(r['w']/2 - .3, cap_style='flat'))
        if sh or g.is_empty or g.area < .5: continue
        if s['c'] > 13 and s['w'] < 5: continue
        for part in getattr(g, 'geoms', [g]):
            if part.geom_type != 'Polygon': continue
            d = [L.project(Point(p)) for p in part.exterior.coords]; cut.append([min(d), max(d), s['c'], s['w']])
    cut.sort(); m = []
    for c in cut:
        if m and c[0] < m[-1][1] + 4: m[-1][1] = max(m[-1][1], c[1]); m[-1][2] = min(m[-1][2], c[2]); m[-1][3] = max(m[-1][3], c[3])
        else: m.append(c[:])
    s0 = 0; e0 = 0
    for c in m + [[full, full, 99, 0]]:
        e1 = c[0]; big = lambda q: q and q[2] <= 10 and r['c'] <= 10 and q[3] > 5
        a, b = s0 + (1.2 if s0 else 0), e1 - (1.2 if e1 < full else 0)
        if b - a > 14:
            fl = (1 if big(e0) and b - a > 26 else 0) | (2 if e1 < full and big(c) and b - a > 26 else 0); marks.append((i, a, b, fl))
        s0 = max(s0, c[1]); e0 = c
print('lane pieces', len(marks), 'zebras', sum(bin(m[3]).count('1') for m in marks))
# ---- cut to cells: outlines only, the page fills them ----
S = 400; cells = []; parts = lambda g: [q for q in getattr(g, 'geoms', [g]) if q.geom_type == 'Polygon']
def cut(g):
    P = parts(g); t = STRtree(P)
    def at(b):
        o = []
        for k in t.query(box(*b)): o += [q for q in parts(shapely.intersection(P[k] if P[k].length < 9000 else sub(P[k], b), box(*b))) if q.area > .15]
        return o
    return at
halves = {}
def sub(p, b): # big polygons are halved again and again, and the halves kept
    k = id(p); x0, z0, x1, z1 = p.bounds; q = p; path = (k,)
    X0, Z0 = math.floor(x0/S)*S, math.floor(z0/S)*S; n = 2**math.ceil(math.log2(max(x1-X0, z1-Z0)/S)); r = [X0, Z0, n]
    while r[2] > 1:
        n = r[2]//2; ax = b[0] >= r[0]+n*S-1; az = b[1] >= r[1]+n*S-1; r = [r[0]+ax*n*S, r[1]+az*n*S, n]; path += ((ax, az),)
        if path not in halves: halves[path] = q.intersection(box(r[0], r[1], r[0]+n*S, r[1]+n*S))
        q = halves[path]
    return q
shapely.prepare(asp); A, Wk, Bd = cut(asp), cut(walk), cut(beds); nv = 0
for ix in range(math.floor((CX-RAD)/S)-2, math.ceil((CX+RAD)/S)+2):
    for iz in range(math.floor((CZ-RAD)/S)-2, math.ceil((CZ+RAD)/S)+2):
        b = (ix*S, iz*S, ix*S+S, iz*S+S); a, w, bd = A(b), Wk(b), Bd(b)
        if a or w: cells.append((ix, iz, a, w, bd))
out = bytearray(struct.pack('<II', len(cells), len(marks)))
for ix, iz, a, w, bd in cells:
    out += struct.pack('<hh', ix, iz)
    for lay, L in enumerate((a, w, bd)):
        out += struct.pack('<H', len(L))
        for q in L:
            rs = [q.exterior, *q.interiors]; out += struct.pack('<H', len(rs))
            for r in rs:
                c = np.round((np.array(r.coords)[:-1] - (ix*S, iz*S))*50).astype(int); c = c[np.any(c != np.roll(c, 1, 0), 1)]; nv += len(c); d = np.diff(c, axis=0, prepend=0); out += struct.pack('<H', len(c)) + d.astype('<i2').tobytes()
                if lay == 1: # which edges are kerbs, next to the asphalt
                    q2 = np.roll(c, -1, 0); mid = (c+q2)/100 + (ix*S, iz*S); out += shapely.dwithin(asp, shapely.points(mid), .16).astype('u1').tobytes()
for i, a, b, fl in marks: out += struct.pack('<HHHB', i, min(65535, round(a*10)), min(65535, round(b*10)), fl)
import gzip; z = gzip.compress(bytes(out), 9, mtime=0); open('phnom-penh/data/streets.bin.gz', 'wb').write(z); print('cells', len(cells), 'corners', nv, len(out), len(z))
