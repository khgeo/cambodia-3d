"""Bake the Phnom Penh city file from this repository's OpenStreetMap tiles (data/13).
Run from the repository root:  python3 phnom-penh/tools/bake.py   (needs shapely)
Local metres: x east, z south, origin LON0/LAT0. Coordinates are stored as delta-encoded decimetres."""
import json, math, gzip, glob, heapq, collections, os
from shapely.geometry import Polygon, box, Point, shape
from shapely.ops import unary_union
from shapely import make_valid

B = (104.860, 11.500, 104.965, 11.615); LON0, LAT0 = 104.925, 11.562
KX, KZ = 109080.0, 110640.0
loc = lambda lon, lat: ((lon - LON0) * KX, -(lat - LAT0) * KZ)
X0, Z0 = loc(B[0], B[3]); X1, Z1 = loc(B[2], B[1]); FRAME = box(X0, Z0, X1, Z1)
OUT = 'phnom-penh/data'

def txy(lon, lat):
    return int((lon + 180) / 360 * 8192), int((1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * 8192)
def dec(a, x, y):
    w = x / 8192 * 360 - 180; s = math.degrees(math.atan(math.sinh(math.pi - 2 * math.pi * (y + 1) / 8192))); o = []; px = py = 0
    for i in range(0, len(a), 2):
        px += a[i]; py += a[i + 1]; o.append(loc(w + px / 1e6, s + py / 1e6))
    return o
def enc(pts):
    o = []; px = pz = 0
    for p in pts:
        x, z = round(p[0] * 10), round(p[1] * 10); o += [x - px, z - pz]; px, pz = x, z
    return o
def h32(n): # small deterministic hash in 0..1
    n = (n ^ 61) ^ (n >> 16); n = (n * 9) & 0xffffffff; n ^= n >> 4; n = (n * 0x27d4eb2d) & 0xffffffff; n ^= n >> 15; return n / 0xffffffff
def obb(pts):
    r = Polygon(pts).minimum_rotated_rectangle
    if r.geom_type != 'Polygon': return None
    c = list(r.exterior.coords); a = math.dist(c[0], c[1]); b = math.dist(c[1], c[2]); i = 0 if a >= b else 1
    ang = math.atan2(c[i + 1][1] - c[i][1], c[i + 1][0] - c[i][0]); m = r.centroid
    return m.x, m.y, max(a, b), min(a, b), ang

x0, y0 = txy(B[0], B[3]); x1, y1 = txy(B[2], B[1]); T = {}
for x in range(x0, x1 + 1):
    for y in range(y0, y1 + 1):
        p = f'data/13/{x}/{y}.json'
        if os.path.exists(p): T[(x, y)] = json.load(open(p))

# ---------- places ----------
P = []
for f in glob.glob('data/places/*.json'):
    for p in json.load(open(f)):
        if B[0] < p[0] < B[2] and B[1] < p[1] < B[3]: P.append(p)
clean = lambda s: s.replace('\u200b', '').strip()

# landmark centres (OpenStreetMap positions); the footprint nearest each centre is replaced by a hand-built model
LM = json.load(open('phnom-penh/tools/landmarks.json'))

# ---------- buildings ----------
bl = []; seen = set()
for (x, y), d in T.items():
    for b in d.get('b', []):
        r = dec(b[3], x, y); k = json.dumps(b[3]) + str((x, y))
        if k in seen or len(r) < 3: continue
        seen.add(k); g = Polygon(r)
        if not g.is_valid: g = make_valid(g); g = max((q for q in getattr(g, 'geoms', [g]) if q.geom_type == 'Polygon'), key=lambda q: q.area, default=None)
        if g is None or g.area < 9: continue
        g = g.simplify(0.25)
        if not FRAME.contains(g.centroid): continue
        bl.append([b[0], b[1] / 10, b[2], g])
print('footprints', len(bl))
from shapely.strtree import STRtree
tree = STRtree([b[3] for b in bl]); drop = set(); info = {}
for L in LM:
    px, pz = loc(L['lon'], L['lat']); L['x'], L['z'] = round(px, 1), round(pz, 1)
    if L.get('fit'): # take size, centre and heading from the mapped footprint
        best = min((i for i in tree.query(Point(px, pz).buffer(60)) if L.get('amin', 150) < bl[i][3].area < L.get('amax', 30000)), key=lambda i: bl[i][3].distance(Point(px, pz)) + 0.3 * bl[i][3].centroid.distance(Point(px, pz)), default=None)
        if best is not None:
            cx, cz, a, b, ang = obb(list(bl[best][3].exterior.coords)); L.update(x=round(cx, 1), z=round(cz, 1), a=round(a, 1), b=round(b, 1), ang=round(ang, 4)); drop.add(best)
            L['ring'] = enc(list(bl[best][3].exterior.coords)[:-1])
    if L.get('clear'):
        c = Point(L['x'], L['z']).buffer(L['clear'])
        for i in tree.query(c):
            if c.contains(bl[i][3].centroid): drop.add(i)
# pagodas: the mapped main hall (or the best sized footprint beside the name) becomes a vihara
wats = []
for p in P:
    n = clean(p[4]).lower()
    if p[2] != 'place_of_worship' or not (clean(p[3]).startswith('វត្ត') or n.startswith('wat ')) or 'mosque' in n: continue
    px, pz = loc(p[0], p[1])
    if any(math.hypot(px - L['x'], pz - L['z']) < L.get('nowat', 60) for L in LM) or any(math.hypot(px - w['px'], pz - w['pz']) < 45 for w in wats): continue
    c = Point(px, pz); best = None; bs = 1e9
    for i in tree.query(c.buffer(110)):
        A = bl[i][3].area
        if i in drop or not 170 < A < 1300: continue
        o = obb(list(bl[i][3].exterior.coords))
        if not o or o[2] / max(o[3], 1) > 3.2 or A / (o[2] * o[3]) < 0.55: continue
        s = bl[i][3].centroid.distance(c) + (0 if bl[i][0] == 6 else 45) - min(A, 700) * 0.03
        if s < bs: bs, best = s, i
    if best is None: continue
    cx, cz, a, b, ang = obb(list(bl[best][3].exterior.coords)); drop.add(best)
    wats.append(dict(px=px, pz=pz, x=round(cx, 1), z=round(cz, 1), a=round(min(a, 42), 1), b=round(min(b, 22), 1), ang=round(ang, 4)))
print('pagodas', len(wats), 'replaced footprints', len(drop))
B_out = []; real = 0
for i, (t, h, lv, g) in enumerate(bl):
    if i in drop: continue
    A = g.area; c = g.centroid; r = h32(int(c.x * 7) * 73856093 ^ int(c.y * 7) * 19349663); D = math.hypot(c.x + 300, c.y + 200)
    mk = next(L for L in LM if L['id'] == 'market')
    if math.hypot(c.x - mk['x'], c.y - mk['z']) < 95: t, h = 9, 3.6 # market stalls round the dome
    elif h > 2 or lv: real += 1; h = h if h > 2 else lv * 3.3
    elif t == 9: h = 4.5
    elif t == 10: h = 3.2
    elif t == 5: h = 8 + 3 * r
    elif t == 6: h = 8
    elif t in (7, 8): h = 3.4 * (3 + int(r * 3))
    elif t == 3: h = 3.3 * (6 + int(r * 6))
    elif A < 45: h = 3.2 + 3.2 * (r > 0.6)
    elif A < 260: h = 3.35 * ((3 + int(r * 2.6)) if D < 3200 else (2 + int(r * 2.4)))
    elif A < 800: h = 3.35 * ((3 + int(r * 4)) if D < 3500 else (2 + int(r * 2.5)))
    else: h = 7 + 6 * r
    ring = list(g.exterior.coords)[:-1]
    if g.exterior.is_ccw: ring = ring[::-1]
    B_out.append([t, round(h * 10)] + enc(ring))
B_out.sort(key=lambda b: math.hypot(b[2], b[3])) # the centre is built first
print('buildings', len(B_out), 'with mapped height', real)

# ---------- water ----------
W = []
for (x, y), d in T.items():
    for w in d.get('w', []):
        rs = [dec(r, x, y) for r in w[0]]
        if len(rs[0]) < 4: continue
        g = make_valid(Polygon(rs[0], [r for r in rs[1:] if len(r) > 3])).buffer(0.15)
        W.append(g)
    for w in d.get('ww', []): # canals as strips
        if w[0] == 2:
            from shapely.geometry import LineString
            W.append(LineString(dec(w[3], x, y)).buffer(max(w[1] / 20, 4)))
wu = unary_union(W).buffer(-0.15).intersection(FRAME).simplify(0.6)
wp = [g for g in getattr(wu, 'geoms', [wu]) if g.geom_type == 'Polygon' and g.area > 120]
W_out = [[enc(list(g.exterior.coords)[:-1])] + [enc(list(i.coords)[:-1]) for i in g.interiors if Polygon(i).area > 60] for g in wp]
land = make_valid(FRAME.difference(unary_union([Polygon(g.exterior, [i for i in g.interiors if Polygon(i).area > 60]) for g in wp])))
G_out = [[enc(list(g.exterior.coords)[:-1])] + [enc(list(i.coords)[:-1]) for i in g.interiors] for g in getattr(land, 'geoms', [land]) if g.geom_type == 'Polygon' and g.area > 5]
print('water', len(W_out), sum(len(r) for w in W_out for r in w) // 2, 'points')

# ---------- land use ----------
U = collections.defaultdict(list)
for (x, y), d in T.items():
    for l in d.get('l', []):
        if l[0] in (1, 4, 5, 6, 7, 15) and len(l[1][0]) >= 8: U[l[0]].append(make_valid(Polygon(dec(l[1][0], x, y), [dec(r, x, y) for r in l[1][1:] if len(r) > 6])).buffer(0.1))
U_out = []
for k, gs in U.items():
    u = unary_union(gs).intersection(FRAME).simplify(0.8)
    for g in getattr(u, 'geoms', [u]):
        if g.geom_type == 'Polygon' and g.area > 60: U_out.append([k, enc(list(g.exterior.coords)[:-1])])
print('land use', len(U_out))

# ---------- roads ----------
parts = collections.defaultdict(list)
for (x, y), d in T.items():
    for r in d.get('r', []):
        if r[0] in (20, 21): continue
        parts[r[6]].append((r[:6], dec(r[7], x, y)))
R = []
for wid, ps in parts.items():
    head = ps[0][0]; ls = [p[1] for p in ps]
    j = True
    while j and len(ls) > 1:
        j = False
        for a in range(len(ls)):
            for b in range(len(ls)):
                if a != b and math.dist(ls[a][-1], ls[b][0]) < 0.6: ls[a] = ls[a] + ls[b][1:]; ls.pop(b); j = True; break
            if j: break
    for l in ls:
        l = [(round(a, 1), round(b, 1)) for a, b in l]; l = [p for i, p in enumerate(l) if i == 0 or p != l[i - 1]]
        cur = [] # keep what is inside the frame
        for p in l + [None]:
            if p and X0 <= p[0] <= X1 and Z0 <= p[1] <= Z1: cur.append(p); continue
            if len(cur) > 1: R.append(dict(c=head[0], s=head[1], l=head[2], w=head[3] / 10, f=head[4], p=cur, n=0))
            cur = []
# bridges: densify, then lift by the distance to the nearest bridge end so ramps meet the ground
def dens(p, st):
    o = [p[0]]
    for a, b in zip(p, p[1:]):
        n = max(1, math.ceil(math.dist(a, b) / st)); o += [(round(a[0] + (b[0] - a[0]) * i / n, 1), round(a[1] + (b[1] - a[1]) * i / n, 1)) for i in range(1, n + 1)]
    return o
gr = collections.defaultdict(list); ends = collections.Counter(); other = set()
for r in R:
    if r['f'] & 2:
        r['p'] = dens(r['p'], 9)
        for a, b in zip(r['p'], r['p'][1:]): d = math.dist(a, b); gr[a].append((b, d)); gr[b].append((a, d))
        ends[r['p'][0]] += 1; ends[r['p'][-1]] += 1
    else: other.update(r['p'])
src = [e for e in ends if e in other or ends[e] == 1]; dist = {s: 0 for s in src}; q = [(0, s) for s in src]; heapq.heapify(q)
while q:
    d, n = heapq.heappop(q)
    if d > dist.get(n, 1e9): continue
    for m, w in gr[n]:
        if d + w < dist.get(m, 1e9): dist[m] = d + w; heapq.heappush(q, (d + w, m))
comp = {}
for n in gr:
    if n in comp: continue
    st = [n]; me = []; comp[n] = None
    while st:
        a = st.pop(); me.append(a)
        for b, _ in gr[a]:
            if b not in comp: comp[b] = None; st.append(b)
    mx = max(dist.get(a, 0) for a in me); H = min(11.0, mx / 13)
    for a in me: comp[a] = H
def lift(p):
    H = comp.get(p, 0); d = dist.get(p, 0)
    if H <= 0.05: return 0
    t = min(1, d / max(H / 0.05, 1)); return round(H * t * t * (3 - 2 * t), 2)

# street names: follow each boulevard from a seed point along the straightest continuation
at = collections.defaultdict(list)
for i, r in enumerate(R):
    at[r['p'][0]].append((i, 0)); at[r['p'][-1]].append((i, 1))
    for p in r['p'][1:-1]: at[p].append((i, 2))
ST = json.load(open('phnom-penh/tools/streets.json')); names = ['']
def hd(r, end): # heading leaving the road at that end
    p = r['p']; a, b = (p[min(2, len(p) - 1)], p[0]) if end == 0 else (p[max(-3, -len(p))], p[-1]); return math.atan2(b[1] - a[1], b[0] - a[0])
for s in ST:
    names.append([s['en'], s['km']]); k = len(names) - 1
    for lon, lat in s['seeds']:
        px, pz = loc(lon, lat); pt = Point(px, pz); best = None; bd = 45
        from shapely.geometry import LineString
        for i, r in enumerate(R):
            if not s['cls'][0] <= r['c'] <= s['cls'][1]: continue
            if min(abs(q[0] - px) + abs(q[1] - pz) for q in r['p']) > 900: continue
            L_ = LineString(r['p']); d = L_.distance(pt)
            if d < bd:
                u = L_.project(pt); a, b = L_.interpolate(max(0, u - 5)), L_.interpolate(u + 5); an = math.degrees(math.atan2(b.y - a.y, b.x - a.x)) % 180
                if s.get('dir') is not None and min(abs(an - s['dir']), 180 - abs(an - s['dir'])) > 35: continue
                bd, best = d, i
        if best is None: print('  no road for', s['en'], lon, lat); continue
        for e0 in (0, 1):
            i, e = best, e0; R[i]['n'] = k; length = 0
            while length < s.get('max', 4000):
                r = R[i]; pend = r['p'][0] if e == 0 else r['p'][-1]; h = hd(r, e); cand = None; cb = s.get('turn', 0.6)
                for j, w in at[pend]:
                    if j == i or w == 2 or not s['cls'][0] <= R[j]['c'] <= s['cls'][1] + 1 or R[j]['n'] == k: continue
                    d = abs((hd(R[j], w) + math.pi - h + math.pi) % (2 * math.pi) - math.pi)
                    if d < cb: cb, cand = d, (j, 1 - w)
                if not cand or R[cand[0]]['n'] not in (0, k): break
                if any(loc(0, s.get('south', 0))[1] < q[1] for q in R[cand[0]]['p']) and s.get('south'): break
                i, e = cand; R[i]['n'] = k; length += sum(math.dist(a, b) for a, b in zip(R[i]['p'], R[i]['p'][1:]))
# parallel carriageways: a same-class one-way road beside a named one shares the name
nm = [(i, LineString(r['p'])) for i, r in enumerate(R) if r['n']]; nt = STRtree([g for _, g in nm])
for r in R:
    if r['n'] or r['c'] > 10 or not r['f'] & 1 or r['f'] & 16 or len(r['p']) < 2: continue
    g = LineString(r['p']); m = g.interpolate(0.5, normalized=True); a, b = r['p'][0], r['p'][-1]; an = math.atan2(b[1] - a[1], b[0] - a[0])
    for j in nt.query(m.buffer(24)):
        i, q = nm[j]
        if abs(R[i]['c'] - r['c']) <= 1 and q.distance(m) < 24:
            u = q.project(m); c, d = q.interpolate(max(0, u - 5)), q.interpolate(u + 5); a2 = math.atan2(d.y - c.y, d.x - c.x)
            if abs(math.sin(an - a2)) < 0.25: r['n'] = R[i]['n']; break
R_out = []
for r in R:
    o = [r['c'], r['l'], round(r['w'] * 10), r['f'] & 19, r['n'], enc(r['p'])]
    if r['f'] & 2: o.append([round(lift(p) * 10) for p in r['p']])
    R_out.append(o)
km = collections.Counter()
for r in R:
    if r['n']: km[names[r['n']][0]] += sum(math.dist(a, b) for a, b in zip(r['p'], r['p'][1:])) / 1000
print('roads', len(R_out), 'bridge parts', sum(1 for r in R if r['f'] & 2)); print({k: round(v, 1) for k, v in km.items()})

# ---------- communes ----------
C = []; g3 = json.load(gzip.open('data/kh_admin3.geojson.gz'))
EN = {'Prampir Meakkakra': '7 Makara', 'Chraoy Chongvar': 'Chroy Changvar', 'Saensokh': 'Sen Sok', 'Pur SenChey': 'Pou Senchey'}
KM = {'Boeng Keng Kang': 'បឹងកេងកង', 'Chamkar Mon': 'ចំការមន', 'Chbar Ampov': 'ច្បារអំពៅ', 'Chraoy Chongvar': 'ជ្រោយចង្វារ', 'Dangkao': 'ដង្កោ', 'Doun Penh': 'ដូនពេញ', 'Mean Chey': 'មានជ័យ', 'Praek Pnov': 'ព្រែកព្នៅ', 'Prampir Meakkakra': '៧មករា', 'Pur SenChey': 'ពោធិ៍សែនជ័យ', 'Russey Keo': 'ឫស្សីកែវ', 'Saensokh': 'សែនសុខ', 'Tuol Kouk': 'ទួលគោក'}
for f in g3['features']:
    p = f['properties']
    if 'Phnom' not in p['pro_en']: continue
    g = shape(f['geometry'])
    for q in getattr(g, 'geoms', [g]):
        c = Polygon([loc(*v[:2]) for v in q.exterior.coords]).buffer(0).intersection(FRAME)
        for c in getattr(c, 'geoms', [c]):
            if c.geom_type == 'Polygon' and c.area > 5000:
                m = c.representative_point(); n = p['com_en'].strip(' *') + ' '
                for a, b in (('Ti Muoy', '1'), ('Ti Pir', '2'), ('Ti Bei', '3'), ('Ti Buon', '4'), ('Ti M ', '1'), ('Ti P ', '2'), ('Ti ', '')): n = n.replace(a, b)
                n = n.strip(); d = p['dis_en'] # khan Boeng Keng Kang was split from Chamkar Mon in 2019
                if n.startswith(('Boeng Keng Kang', 'Olympic', 'Tumnob', 'Tuol Svay')): d = 'Boeng Keng Kang'
                C.append([n, EN.get(d, d), KM[d], round(m.x), round(m.y), enc(list(c.simplify(3).exterior.coords)[:-1])])
print('communes', len(C))

# ---------- place list ----------
cat = {'marketplace': 'market', 'hospital': 'health', 'university': 'study', 'place_of_worship': 'wat'}; PL = []; used = set()
for p in P:
    if p[2] not in cat or not p[4]: continue
    k = cat[p[2]]; e, m = clean(p[4]), clean(p[3]); x, z = loc(p[0], p[1])
    if k == 'wat':
        w = next((w for w in wats if abs(w['px'] - x) < 1 and abs(w['pz'] - z) < 1), None)
        if not w: continue
        x, z = w['x'], w['z']; e = e.split(' called')[0].split(' (')[0]; m = m.split(' ហៅ')[0]
    if k in ('health', 'study') and not m: continue
    if k == 'market' and not (e.startswith('Phsar') or 'Market' in e): continue
    if k == 'health' and not any(q in e for q in ('Calmette', 'Kantha', 'Khmer-Soviet', 'Ang Duong', 'Ket Mealea', 'Kossamak', 'Municipal', 'Pediatric', 'Cho Ray', 'Royal Phnom')): continue
    if k == 'study' and any(q in e for q in ('Tax School', 'Faculty', 'Banking', 'Institute')): continue
    if e in used or any(math.hypot(x - L['x'], z - L['z']) < 70 for L in LM): continue
    used.add(e); e = e.split(' (')[0]; PL.append([k, e, m.split(' (')[0], round(x), round(z)])
print('places', collections.Counter(p[0] for p in PL))
for w in wats: w.pop('px'); w.pop('pz')
os.makedirs(OUT, exist_ok=True)
def save(n, o):
    s = json.dumps(o, ensure_ascii=False, separators=(',', ':')); open(f'{OUT}/{n}', 'w').write(s); print(n, round(len(s.encode()) / 1e3), 'KB,', round(len(gzip.compress(s.encode())) / 1e3), 'KB gzipped')
save('city.json', dict(b=B_out)); save('roads.json', dict(names=names, r=R_out))
save('land.json', dict(bounds=B, origin=[LON0, LAT0], k=[KX, KZ], frame=[round(v, 1) for v in (X0, Z0, X1, Z1)], w=W_out, g=G_out, u=U_out))
save('places.json', dict(lm=[{k: v for k, v in L.items() if k not in ('fit', 'amin', 'amax', 'nowat')} for L in LM], wats=wats, pl=PL, com=C, stats=dict(buildings=len(B_out) + len(drop), mapped=real)))
