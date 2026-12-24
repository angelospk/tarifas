# Makes public/photo/passenger.bin and passenger.webp: the person on the back seat, as the mirror shows them (src/cab/passenger.js).
# The body, its ages, features and expressions are those of MakeHuman, which are free for any use (CC0). They come in a Python package:
#   pip download anny --no-deps && unzip anny*.whl 'anny/data/mpfb2/*'
#   pip install numpy scipy pillow trimesh embreex fast-simplification
#   python tools/passenger.py anny/data/mpfb2
# In here: metres, x forward, y up, z to the right, as in the cab. The origin is between the eyes.
import gzip, json, struct, sys
from pathlib import Path
import fast_simplification
import numpy as np
import trimesh
from PIL import Image

SRC, OUT = Path(sys.argv[1]), Path(__file__).parent.parent / 'public/photo'

# ---------------------------------------------------------------- the model
v, vt, faces, group = [], [], {}, None
for line in open(SRC / '3dobjs/base.obj'):
    p = line.split()
    if not p: continue
    if p[0] == 'v': v.append([float(x) for x in p[1:4]])
    elif p[0] == 'vt': vt.append([float(x) for x in p[1:3]])
    elif p[0] == 'g': group = p[1]
    elif p[0] == 'f': faces.setdefault(group, []).append([[int(a) - 1 for a in q.split('/')[:2]] for q in p[1:]])
V, VT = np.array(v), np.array(vt)
N = len(V)

def target(name):
    d = np.zeros((N, 3))
    for line in gzip.open(SRC / f'targets/{name}.target.gz', 'rt'):
        p = line.split()
        if len(p) == 4 and p[0] != '#': d[int(p[0])] = [float(x) for x in p[1:]]
    return d
both = lambda name: target(name.replace('*', 'l')) + target(name.replace('*', 'r'))
macro = lambda race, sex, age: target(f'macrodetails/{race}-{sex}-{age}')
build = lambda sex, age, muscle, weight: target(f'macrodetails/universal-{sex}-{age}-{muscle}muscle-{weight}weight')

man, woman = macro('caucasian', 'male', 'young'), macro('caucasian', 'female', 'young')
man = man + build('male', 'young', 'average', 'average')
woman = woman + build('female', 'young', 'average', 'average')
mean = (man + woman) / 2
rest = V + mean

# ---------------------------------------------------------------- sitting down
rig = json.load(open(SRC / 'rigs/standard/rig.game_engine.json'))
rig = rig.get('bones', rig)
weights = json.load(open(SRC / 'rigs/standard/weights.game_engine.json'))['weights']
where = {g[6:]: np.unique([q[0] for f in F for q in f]) for g, F in faces.items() if g.startswith('joint-')}
joint = lambda n: rest[where[n]].mean(0)
unit = lambda a: np.asarray(a, float) / np.linalg.norm(a)

def turn(a, b):
    """The shortest way from one direction to another."""
    a, b = unit(a), unit(b)
    w, c = np.cross(a, b), a @ b
    K = np.array([[0, -w[2], w[1]], [w[2], 0, -w[0]], [-w[1], w[0], 0]])
    return np.eye(3) + K + K @ K / (1 + c)
def tilt(deg):
    c, s = np.cos(np.radians(deg)), np.sin(np.radians(deg))
    return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])  # positive: nods

LEAN = -9
pose = {'pelvis': (joint('pelvis'), tilt(LEAN)), 'neck_01': (joint('neck'), tilt(5)), 'head': (joint('head'), tilt(5))}
for s, m in (('l', 1), ('r', -1)):
    sh, el, ha, hip, knee, ank = (joint(f'{s}-{n}') for n in ('shoulder', 'elbow', 'hand', 'upper-leg', 'knee', 'ankle'))
    un = tilt(-LEAN)
    up = turn(el - sh, un @ np.array([m * 0.2, -0.95, 0.16]))
    fore = turn(ha - el, un @ np.array([m * -0.34, -0.3, 0.9]))
    pose[f'clavicle_{s}'] = (joint(f'{s}-clavicle'), np.eye(3))
    pose[f'upperarm_{s}'] = (sh, up)
    pose[f'lowerarm_{s}'] = (el, up.T @ fore)
    leg = turn(knee - hip, un @ np.array([m * 0.17, -0.02, 1.0]))
    pose[f'thigh_{s}'] = (hip, leg)
    pose[f'calf_{s}'] = (knee, leg.T @ turn(ank - knee, un @ np.array([m * 0.02, -1.0, 0.06])))

def world(bone):
    """How a bone lies when everything before it has moved: a turn and a shift."""
    if not bone: return np.eye(3), np.zeros(3)
    R, t = world(rig[bone]['parent'])
    if bone not in pose: return R, t
    at, r = pose[bone]
    return R @ r, R @ (at - r @ at) + t
skinR, skinT, total = np.zeros((N, 3, 3)), np.zeros((N, 3)), np.zeros(N)
share = {}
for bone, l in weights.items():
    R, t = world(bone)
    i, w = np.array([a for a, _ in l], int), np.array([b for _, b in l])
    np.add.at(skinR, i, w[:, None, None] * R); np.add.at(skinT, i, w[:, None] * t); np.add.at(total, i, w)
    share[bone] = np.zeros(N)
    np.add.at(share[bone], i, w)
total[total == 0] = 1
skinR /= total[:, None, None]; skinT /= total[:, None]

eyes = np.unique([q[0] for g in ('helper-l-eye', 'helper-r-eye') for f in faces[g] for q in f])
seated = np.einsum('nij,nj->ni', skinR, rest) + skinT
O = seated[eyes].mean(0)
game = lambda p: np.stack([p[..., 2], p[..., 1], -p[..., 0]], -1) / 10
P = game(seated - O)

def moved(d, still=True):
    """A shape as it is when sitting. still: grown from the eyes, so that heads stay where they are."""
    d = np.einsum('nij,nj->ni', skinR, d)
    return game(d - d[eyes].mean(0) if still else d)

# ---------------------------------------------------------------- the parts of it that anybody can see
SKIN, TOP, LEGS, HAIR, EYE, MOUTH, LASH = 0, 1, 2, 3, 4, 5, 6
of = lambda names: sum(share[b] for b in names)
hands = of([b for b in share if any(k in b for k in ('hand', 'thumb', 'index', 'middle', 'ring', 'pinky'))])
arms = of([b for b in share if 'arm' in b])
feet = of([b for b in share if 'foot' in b or 'ball' in b])
legs = of([b for b in share if 'thigh' in b or 'calf' in b])
head = share['head']

tris = lambda F: [[f[0], f[k], f[k + 1]] for f in F for k in range(1, len(f) - 1)]
parts = []  # (slot, list of triangles, each three of (point, place in the picture))
chest = lambda f: all(rest[q[0]][1] > 4.3 for q in f) and max(arms[q[0]] for q in f) < 0.35
body = tris(faces['body'])
inside = lambda f: all(rest[q[0]][2] < 1.33 and abs(rest[q[0]][0]) < 0.45 and rest[q[0]][1] < 7.05 and rest[q[0]][1] > 6.0 for q in f) and all(VT[q[1]][1] < 0.16 for q in f)
parts.append((SKIN, [f for f in body if chest(f) and not inside(f)]))
parts.append((MOUTH, [f for f in body if inside(f)]))
tights = tris(faces['helper-tights'])
parts.append((TOP, [f for f in tights if max(legs[q[0]] for q in f) < 0.5 and max(hands[q[0]] for q in f) < 0.6 and max(feet[q[0]] for q in f) < 0.1]))
parts.append((LEGS, [f for f in tights if max(legs[q[0]] for q in f) >= 0.5 and max(feet[q[0]] for q in f) < 0.6]))
for s in 'lr': parts.append((EYE, tris(faces[f'helper-{s}-eye'])))
parts.append((MOUTH, tris(faces['helper-upper-teeth'])))
for s in 'lr': parts.append((LASH, tris(faces[f'helper-{s}-eyelashes-2'])))

# the part of the model's own picture that ours shows, across (forehead to chin) and down (from ear to ear)
U0, U1, W0, W1 = 0.655, 1.0, 0.31, 0.655
shown = lambda q: rest[q[0]][1] > 5.9 and U0 < VT[q[1]][0] < U1 and W0 < VT[q[1]][1] < W1

points, corner, index = {}, {}, []   # corners share points where only the picture has a seam
slot, uv, frm, inface = [], [], [], []
for k, F in parts:
    for f in F:
        ours = k == SKIN and all(shown(q) for q in f)
        for p, t in f:
            pt = points.setdefault(p, len(points))
            key = (pt, t, k, ours)
            if key not in corner: corner[key] = len(corner); slot.append(k); uv.append(VT[t]); frm.append(pt); inface.append(ours)
            index.append(corner[key])
own = np.array(list(points))
at = P[own]
slot, uv, frm, inface, index = np.array(slot), np.array(uv), np.array(frm), np.array(inface), np.array(index).reshape(-1, 3)

# hands are seen by whoever looks round: a quarter of their points will do. They keep their shape whoever it is
for s in 'lr':
    side = share[f'hand_{s}'] + of([b for b in share if b.endswith('_' + s) and any(k in b for k in ('thumb', 'index', 'middle', 'ring', 'pinky'))])
    F = np.array([[q[0] for q in f] for f in body if min(side[q[0]] for q in f) > 0.25])
    u, inv = np.unique(F, return_inverse=True)
    hp, hf = fast_simplification.simplify(P[u].astype(np.float32), inv.reshape(-1, 3).astype(np.int32), 0.74)
    n0, c0 = len(at), len(slot)
    at = np.vstack([at, hp]); own = np.concatenate([own, np.full(len(hp), -1)])
    slot = np.concatenate([slot, np.full(len(hp), SKIN)]); uv = np.vstack([uv, np.zeros((len(hp), 2))])
    frm = np.concatenate([frm, n0 + np.arange(len(hp))]); inface = np.concatenate([inface, np.zeros(len(hp), bool)]); index = np.vstack([index, hf + c0])
print('corners', len(slot), 'points', len(at), 'triangles', len(index), {int(k): int((slot == k).sum()) for k in np.unique(slot)})

# ---------------------------------------------------------------- how people differ, and what their faces do
young = [macro('caucasian', s, 'young') for s in ('male', 'female')]
race = lambda r: sum(macro(r, s, 'young') - y for s, y in zip(('male', 'female'), young)) / 2
weigh = lambda w: sum(build(s, 'young', 'average', w) - build(s, 'young', 'average', 'average') for s in ('male', 'female')) / 2
shapes = {
    'woman': (woman - man) / 2,
    'oldMan': macro('caucasian', 'male', 'old') - young[0],
    'oldWoman': macro('caucasian', 'female', 'old') - young[1],
    'african': race('african'), 'asian': race('asian'),
    'heavy': weigh('max'), 'thin': weigh('min'),
    'fat': target('head/head-fat-incr'), 'round': target('head/head-round'), 'square': target('head/head-square'), 'long': target('head/head-oval'), 'taper': target('head/head-invertedtriangular'),
    'aged': target('head/head-age-incr'),
    'hump': target('nose/nose-hump-incr'), 'noseWide': target('nose/nose-scale-horiz-incr'), 'noseLong': target('nose/nose-scale-vert-incr'), 'noseDeep': target('nose/nose-scale-depth-incr'), 'noseTip': target('nose/nose-point-up'), 'noseBig': target('nose/nose-volume-incr'),
    'lips': target('mouth/mouth-lowerlip-height-incr') + target('mouth/mouth-upperlip-height-incr') + target('mouth/mouth-upperlip-volume-incr') * 0.6 + target('mouth/mouth-lowerlip-volume-incr') * 0.6,
    'mouthWide': target('mouth/mouth-scale-horiz-incr'),
    'chinWide': target('chin/chin-width-incr'), 'chinOut': target('chin/chin-prominent-incr'), 'chinLong': target('chin/chin-height-incr'), 'jaw': target('chin/chin-bones-incr'),
    'cheekBones': both('cheek/*-cheek-bones-incr'), 'cheeks': both('cheek/*-cheek-volume-incr'),
    'eyesBig': both('eyes/*-eye-scale-incr'), 'eyesOut': target('eyes/l-eye-trans-out') + target('eyes/r-eye-trans-out'), 'eyesTilt': both('eyes/*-eye-corner2-up'), 'eyeBags': both('eyes/*-eye-bag-incr'), 'eyeFold': both('eyes/*-eye-eyefold-down'),
    'browsUp': target('eyebrows/eyebrows-trans-up'), 'browsOut': target('eyebrows/eyebrows-trans-forward'), 'browsTilt': target('eyebrows/eyebrows-angle-up'),
    'ears': both('ears/*-ear-wing-incr'), 'forehead': target('forehead/forehead-trans-forward'), 'neckDouble': target('neck/neck-double-incr'),
}
unitof = lambda n: target(f'expression/units/caucasian/{n}')
moves = {
    'blink': unitof('eye-left-closure') + unitof('eye-right-closure'),
    'open': unitof('mouth-open'),
    'smile': unitof('mouth-corner-puller'),
    'raise': unitof('eyebrows-left-up') + unitof('eyebrows-right-up'),
}
def pack(d):
    d = np.where(own[:, None] >= 0, d[np.maximum(own, 0)], 0)
    big = np.abs(d).max()
    ids = np.nonzero(np.abs(d).max(1) > max(big * 0.012, 0.00012))[0]
    return ids, np.round(d[ids] / big * 127).astype(np.int8), big / 127

# ---------------------------------------------------------------- how much sky each point sees
from trimesh.ray.ray_pyembree import RayMeshIntersector
flat = at[frm][index]
mesh = trimesh.Trimesh(at[frm], index, process=False)
whole = trimesh.Trimesh(at, frm[index], process=False)
normal = whole.vertex_normals.copy()
solid = np.isin(slot[index[:, 0]], (SKIN, TOP, LEGS))
ray = RayMeshIntersector(trimesh.Trimesh(at, frm[index][solid], process=False))
def seen(p, n, count, reach):
    """Share of the half sphere over a point from which light comes in, by where it comes from."""
    k = np.arange(count) + 0.5
    z, a = np.sqrt(1 - k / count), k * 2.399963
    local = np.stack([np.sqrt(k / count) * np.cos(a), np.sqrt(k / count) * np.sin(a), z], 1)
    t = np.cross(n, np.where(np.abs(n[:, :1]) < 0.8, [[1.0, 0, 0]], [[0, 1.0, 0]])); t /= np.linalg.norm(t, axis=1, keepdims=True)
    b = np.cross(n, t)
    d = local[None, :, 0:1] * t[:, None] + local[None, :, 1:2] * b[:, None] + local[None, :, 2:3] * n[:, None]
    o = np.repeat(p[:, None] + n[:, None] * 0.0006, count, 1)
    d, o = d.reshape(-1, 3), o.reshape(-1, 3)
    hits, who, _ = ray.intersects_location(o, d, multiple_hits=False)
    light = np.ones(len(o))
    light[who] = np.clip(np.linalg.norm(hits - o[who], axis=1) / reach, 0, 1) ** 0.6
    return light.reshape(-1, count).mean(1)
ao = seen(at, normal, 160, 0.2)[frm]
X, Y, Z = at[frm].T
inside = np.abs(Y - np.interp(np.abs(Z), [0, 0.012, 0.0255], [-0.0642, -0.0632, -0.0650]))
ao = np.where((slot == SKIN) & (X > -0.03) & (np.abs(Z) < 0.026), ao * (0.25 + 0.75 * np.clip(inside / 0.0035, 0, 1)), ao)  # no sun between the lips
print('light', ao.min().round(2), ao.mean().round(2))

# ---------------------------------------------------------------- where hair can grow, and where a collar lies: places on the body that go along with its shape
bodyF = frm[index][np.isin(slot[index[:, 0]], (SKIN,))]
clothF = frm[index][np.isin(slot[index[:, 0]], (TOP,))]
def net(centre, dirs, F):
    m = trimesh.Trimesh(at, F, process=False)
    R = RayMeshIntersector(m)
    o = np.repeat(np.array([centre]), len(dirs), 0) if np.ndim(centre) == 1 else centre
    loc, who, tri = R.intersects_location(o, dirs, multiple_hits=True)
    out, far = np.full((len(dirs), 3), -1), np.full(len(dirs), -1.0)
    bary = np.zeros((len(dirs), 3))
    dist = np.linalg.norm(loc - o[who], axis=1)
    for l, w, t, q in zip(loc, who, tri, dist):
        if q > far[w]: far[w] = q; out[w] = F[t]; bary[w] = trimesh.triangles.points_to_barycentric(at[F[t]][None], l[None])[0]
    assert (far > 0).all(), f'{(far <= 0).sum()} rays miss'
    return out, bary, far
HC = np.array([-0.075, 0.018, 0.0])  # the middle of the skull
RH, CH = 25, 64
hd = []
for r in range(RH):
    for c in range(CH):
        th, ph = np.radians(2 + (r / (RH - 1)) * 138), c / CH * 2 * np.pi  # from the crown down, and all round from the front to the right
        hd.append([np.sin(th) * np.cos(ph), np.cos(th), np.sin(th) * np.sin(ph)])
hd = np.array(hd) @ np.array([[np.cos(0.35), np.sin(0.35), 0], [-np.sin(0.35), np.cos(0.35), 0], [0, 0, 1]])  # the crown is further back than the middle
skull = net(HC, hd, bodyF)

RC, CC = 16, 48
neck = np.array([-0.105, -0.205, 0.0])
cd = []
for r in range(RC):
    for c in range(CC):
        el, ph = np.radians(52 - (r / (RC - 1)) * 66), c / CC * 2 * np.pi
        cd.append([np.cos(el) * np.cos(ph), np.sin(el), np.cos(el) * np.sin(ph)])
collar = net(neck, np.array(cd), np.vstack([bodyF, clothF]))


# ---------------------------------------------------------------- one picture for all faces: four masks, painted where the points of an average face are
S = 512
spot = np.zeros((len(slot), 2))
spot[inface] = np.stack([(uv[inface, 0] - U0) / (U1 - U0), (uv[inface, 1] - W0) / (W1 - W0)], 1)
faceF = index[inface[index].all(1)]
# every dot of the picture: which place on the face it is
where3, normal3, hit = np.zeros((S, S, 3)), np.zeros((S, S, 3)), np.zeros((S, S), bool)
for f in faceF:
    q = spot[f] * S
    lo, hi = np.floor(q.min(0)).astype(int) - 1, np.ceil(q.max(0)).astype(int) + 1
    lo, hi = np.maximum(lo, 0), np.minimum(hi, S)
    if (hi <= lo).any(): continue
    X, Y = np.meshgrid(np.arange(lo[0], hi[0]) + 0.5, np.arange(lo[1], hi[1]) + 0.5)
    a, b, c = q
    det = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
    if abs(det) < 1e-9: continue
    k1 = ((X - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (Y - a[1])) / det
    k2 = ((b[0] - a[0]) * (Y - a[1]) - (X - a[0]) * (b[1] - a[1])) / det
    ok = (k1 >= -0.02) & (k2 >= -0.02) & (k1 + k2 <= 1.02)
    if not ok.any(): continue
    w = np.stack([1 - k1 - k2, k1, k2], -1)[ok]
    yy, xx = Y[ok].astype(int), X[ok].astype(int)
    where3[yy, xx] = w @ at[frm[f]]
    normal3[yy, xx] = w @ normal[frm[f]]
    hit[yy, xx] = True

x, y, z = where3[..., 0], where3[..., 1], np.abs(where3[..., 2])
sm = lambda a, b, t: (lambda k: k * k * (3 - 2 * k))(np.clip((t - a) / (b - a), 0, 1))
def noise(scale, seed):
    """Smooth noise over places in the head."""
    g = np.random.default_rng(seed).random((32, 32, 32))
    q = where3 * scale + 64
    i = np.floor(q).astype(int); f = q - i; f = f * f * (3 - 2 * f)
    o = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                o = o + g[(i[..., 0] + dx) % 32, (i[..., 1] + dy) % 32, (i[..., 2] + dz) % 32] * np.where(dx, f[..., 0], 1 - f[..., 0]) * np.where(dy, f[..., 1], 1 - f[..., 1]) * np.where(dz, f[..., 2], 1 - f[..., 2])
    return o


def near(line, wide):
    """1 on a line through these places (z, y), and 0 from `wide` metres off."""
    best = np.full(x.shape, 9.0)
    for (z0, y0), (z1, y1) in zip(line, line[1:]):
        dz, dy = z1 - z0, y1 - y0
        t = np.clip(((z - z0) * dz + (y - y0) * dy) / (dz * dz + dy * dy), 0, 1)
        best = np.minimum(best, np.hypot(z - z0 - dz * t, y - y0 - dy * t))
    return 1 - sm(0, wide, best)
along = lambda pts, q: np.interp(q, *zip(*pts))

# brows: short hairs that lie outwards, thin at the end
mid = along([(0.008, 0.0142), (0.016, 0.0168), (0.030, 0.0198), (0.038, 0.0194), (0.053, 0.0132)], z)
thick = along([(0.008, 0.0016), (0.014, 0.0032), (0.028, 0.0036), (0.040, 0.0028), (0.053, 0.0010)], z)
t = (y - mid) / thick
hairs = noise(np.array([200, 260, 900.0]), 1) * 0.6 + noise(np.array([300, 700, 420.0]), 2) * 0.4
fringe = 1 - sm(0.3, 1.3, np.abs(t) + (noise(600.0, 3) - 0.5) * 0.45)
brow = fringe * sm(0.007, 0.014, z) * (1 - sm(0.047, 0.055, z)) * (0.62 + 0.5 * sm(0.3, 0.7, hairs)) * (x > -0.03)

# lips, a little redder towards where they meet
upper = along([(0, -0.0560), (0.0065, -0.0546), (0.015, -0.0590), (0.0225, -0.0634), (0.0255, -0.0650)], z)
lower = along([(0, -0.0770), (0.010, -0.0762), (0.018, -0.0718), (0.0255, -0.0655)], z)
lip = sm(-0.0008, 0.0010, upper - y) * sm(-0.0010, 0.0014, y - lower) * (1 - sm(0.0245, 0.0262, z)) * (x > -0.02)
seam = along([(0, -0.0642), (0.012, -0.0632), (0.0255, -0.0650)], z)
lip *= 0.72 + 0.28 * (1 - sm(0, 0.006, np.abs(y - seam)))

# where a beard grows: from before the ears down along the jaw, over the lip and on the chin, thinner on the cheeks
edge = along([(0, -0.030), (0.017, -0.036), (0.024, -0.050), (0.032, -0.062), (0.045, -0.050), (0.058, -0.022), (0.066, 0.004), (0.09, 0.01)], z)
beard = sm(0.004, -0.008, y - edge + (noise(260.0, 4) - 0.5) * 0.008) * (1 - lip) * sm(-0.145, -0.115, y)
beard *= 1 - 0.75 * near([(0.013, -0.082), (0.018, -0.086)], 0.007)  # the bare spots under the corners of the mouth
beard *= 1 - (np.abs(y + 0.034) < 0.012) * (z < 0.017) * (x > 0.012) * 1.0  # not on the nose
beard *= 0.55 + 0.45 * sm(0.25, 0.7, noise(1400.0, 5))

# what years leave: lines on the forehead, round the eyes and the mouth
wave = (noise(70.0, 6) - 0.5) * 0.005
keep = y
y = y + wave
lines = np.zeros_like(x)
for h, w, l in ((0.036, 0.8, 0.036), (0.047, 1.0, 0.042), (0.058, 0.7, 0.036)): lines = np.maximum(lines, w * near([(0, h), (l, h + 0.002)], 0.0030))
y = keep
for pts, w, wide in (
    ([(0.0175, -0.030), (0.0225, -0.042), (0.0290, -0.054), (0.0320, -0.066)], 1.0, 0.0030),   # from the nose to the mouth
    ([(0.0270, -0.068), (0.0290, -0.078), (0.0280, -0.088)], 0.6, 0.0026),
    ([(0.0130, -0.0100), (0.0200, -0.0170), (0.0310, -0.0190), (0.0420, -0.0140)], 0.8, 0.0026),   # under the eyes
    ([(0.0490, 0.0010), (0.0600, 0.0060)], 0.8, 0.0014), ([(0.0490, -0.0020), (0.0610, -0.0030)], 0.8, 0.0014), ([(0.0480, -0.0050), (0.0590, -0.0120)], 0.7, 0.0014),
    ([(0.0060, 0.0090), (0.0070, 0.0210)], 0.45, 0.0022),
): lines = np.maximum(lines, w * near(pts, wide))
lines *= hit

sheet = np.zeros((S * 2, S * 2))
for (r, c), m in zip(((0, 0), (0, 1), (1, 0), (1, 1)), (brow, lip, beard, lines)):
    m = np.where(hit, np.clip(m, 0, 1), 0)
    fill, full = m.copy(), hit.astype(float)  # past the edge of the face it goes on for a few dots, or the seam shows
    for _ in range(6):
        ring = [np.roll(a, d, ax) for a in (fill * full, full) for ax in (0, 1) for d in (1, -1)]
        n = sum(ring[4:])
        fill = np.where(full > 0, fill, np.where(n > 0, sum(ring[:4]) / np.maximum(n, 1e-6), 0)); full = np.maximum(full, n > 0)
    m = fill * (full > 0)
    m[:3], m[-3:], m[:, :3], m[:, -3:] = 0, 0, 0, 0
    sheet[r * S:(r + 1) * S, c * S:(c + 1) * S] = m
Image.fromarray((sheet * 255).round().astype(np.uint8)).save(OUT / 'passenger.webp', quality=82, method=6)

# ---------------------------------------------------------------- and all of it in one file: a line of JSON that says what comes where, then the numbers
blob, table = bytearray(), {}
def put(name, a, kind):
    while len(blob) % 4: blob.append(0)
    a = np.ascontiguousarray(a, kind)
    table[name] = [len(blob), a.size]
    blob.extend(a.tobytes())
FINE = 3.0 / 65535  # everybody fits into three metres
white = (slot == MOUTH) & np.isin(own[frm], [q[0] for f in faces['helper-upper-teeth'] for q in f])  # of what is in the mouth
at[np.unique(frm[white])] += [0.005, -0.0055, 0]  # low enough to be seen when somebody speaks
put('at', np.round(at / FINE), '<i2')
put('from', frm, '<u2'); put('index', index, '<u2'); put('slot', slot, 'u1'); put('ao', np.round(ao * 255), 'u1')
put('spot', np.round(np.where(inface[:, None], spot, white[:, None]) * 65535), '<u2')
put('skull', skull[0], '<u2'); put('skullAt', np.round(np.clip(skull[1], 0, 1) * 255), 'u1')
put('headShare', np.round(np.where(own >= 0, np.clip(share['head'] + 0.45 * share['neck_01'], 0, 1)[np.maximum(own, 0)], 0) * 255), 'u1')
put('collar', collar[0], '<u2'); put('collarAt', np.round(np.clip(collar[1], 0, 1) * 255), 'u1')
more = {}
for kind, l in (('shapes', {k: moved(d) for k, d in shapes.items()}), ('moves', {k: moved(d, False) for k, d in moves.items()})):
    more[kind] = {}
    for k, d in l.items():
        ids, q, unit_ = pack(d)
        put(k + 'I', ids, '<u2'); put(k + 'D', q, 'i1')
        more[kind][k] = round(float(unit_), 9)
info = json.dumps({'fine': FINE, 'table': table, **more, 'skullGrid': [RH, CH], 'collarGrid': [RC, CC]}, separators=(',', ':')).encode()
info += b' ' * (-len(info) % 4)
(OUT / 'passenger.bin').write_bytes(struct.pack('<I', len(info)) + info + bytes(blob))
print({k: len(gzip.compress((OUT / k).read_bytes())) // 1024 for k in ('passenger.bin', 'passenger.webp')}, 'KB')
