"""Convierte el modelo original de Zip (zip.glb) en piezas físicas.

Cada pieza usa la misma topología: un cubo con 6 caras de 8x8 vértices (384).
La superficie exterior se toma del modelo original con rayos, de modo que con
las piezas cerradas Zip es idéntico al original.

Uso: python3 tools/zip_piezas.py recursos/03-personaje/zip.glb public/datos
"""
import json, struct, sys, os
import numpy as np

N = 8
CT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}


def load(path):
    b = open(path, 'rb').read()
    off, js, bi = 12, None, None
    while off < len(b):
        l, t = struct.unpack('<II', b[off:off + 8])
        if t == 0x4E4F534A: js = json.loads(b[off + 8:off + 8 + l])
        else: bi = b[off + 8:off + 8 + l]
        off += 8 + l
    return js, bi


def accessor(g, b, i):
    a = g['accessors'][i]; bv = g['bufferViews'][a['bufferView']]
    n = NC[a['type']]; dt = CT[a['componentType']]
    o = bv.get('byteOffset', 0) + a.get('byteOffset', 0)
    st = bv.get('byteStride'); size = n * np.dtype(dt).itemsize
    if st and st != size:
        raw = np.frombuffer(b, np.uint8, count=st * a['count'] - (st - size), offset=o)
        raw = np.concatenate([raw, np.zeros(st - size, np.uint8)]).reshape(a['count'], st)
        return np.frombuffer(raw[:, :size].tobytes(), dt).reshape(-1, n)
    return np.frombuffer(b, dt, count=n * a['count'], offset=o).reshape(-1, n)


def islands(P, Nn, I):
    q = np.round(P * 1e4).astype(np.int64)
    _, inv = np.unique(q, axis=0, return_inverse=True); inv = inv.reshape(-1)
    par = np.arange(inv.max() + 1)
    def f(x):
        while par[x] != x: par[x] = par[par[x]]; x = par[x]
        return x
    for a, c, d in inv[I]:
        ra = f(a); par[f(c)] = ra; par[f(d)] = ra
    roots = np.array([f(x) for x in range(len(par))]); tr = roots[inv[I][:, 0]]
    out = []
    for r in np.unique(tr):
        t = I[tr == r]; u = np.unique(t); m = -np.ones(len(P), int); m[u] = np.arange(len(u))
        out.append(dict(P=P[u].astype(float), N=Nn[u].astype(float), T=m[t]))
    return sorted(out, key=lambda c: -len(c['T']))


def cast(comp, O, D):
    """Impactos con reintento: un rayo que cae justo en una arista se desvía una fracción mínima."""
    pos, nor, ok = _cast(comp, O, D)
    rng = np.random.default_rng(7)
    for k in range(10):
        if ok.all(): break
        i = np.where(~ok)[0]
        d = D[i] + rng.normal(0, 2e-5 * 2 ** k, (len(i), 3)); d /= np.linalg.norm(d, axis=1)[:, None]
        p, n, o = _cast(comp, O[i], d); pos[i[o]], nor[i[o]] = p[o], n[o]; ok[i[o]] = True
    P, Nn = comp['P'], comp['N']
    for i in np.where(~ok)[0]:
        w = P - O[i]; w /= np.linalg.norm(w, axis=1)[:, None] + 1e-9
        j = (w @ D[i]).argmax(); pos[i] = P[j]; nor[i] = Nn[j]
    nor /= np.linalg.norm(nor, axis=1)[:, None] + 1e-9
    return pos, nor, (~ok).sum()


def _cast(comp, O, D):
    """Primer impacto de cada rayo (O,D) contra el componente. Devuelve posición y normal suave."""
    P, Nn, T = comp['P'], comp['N'], comp['T']
    A = P[T[:, 0]]; E1 = P[T[:, 1]] - A; E2 = P[T[:, 2]] - A
    pos = np.zeros_like(D); nor = np.zeros_like(D); ok = np.zeros(len(D), bool)
    for s in range(0, len(D), 256):
        d = D[s:s + 256][:, None, :]; o = O[s:s + 256][:, None, :]
        h = np.cross(d, E2[None]); det = np.einsum('ijk,jk->ij', h, E1)
        with np.errstate(divide='ignore', invalid='ignore'):
            f = 1.0 / det
            sv = o - A[None]
            u = f * np.einsum('ijk,ijk->ij', sv, h)
            q = np.cross(sv, E1[None])
            v = f * np.einsum('ijk,ijk->ij', np.broadcast_to(d, q.shape), q)
            t = f * np.einsum('jk,ijk->ij', E2, q)
        good = (np.abs(det) > 1e-14) & (u >= -1e-6) & (v >= -1e-6) & (u + v <= 1 + 1e-6) & (t > 1e-5)
        t = np.where(good, t, np.inf); k = t.argmin(1); r = np.arange(len(k)); hit = np.isfinite(t[r, k])
        uu, vv = u[r, k], v[r, k]
        nn = (1 - uu - vv)[:, None] * Nn[T[k, 0]] + uu[:, None] * Nn[T[k, 1]] + vv[:, None] * Nn[T[k, 2]]
        pos[s:s + 256] = O[s:s + 256] + D[s:s + 256] * np.where(hit, t[r, k], 0)[:, None]
        nor[s:s + 256] = nn; ok[s:s + 256] = hit
    return pos, nor, ok


G = np.linspace(-1, 1, N)


def cube():
    """Puntos de la superficie del cubo [-1,1]^3 con el orden de caras +X -X +Y -Y +Z -Z."""
    out = []
    for face in range(6):
        for j in range(N):
            for i in range(N):
                a, b = G[i], G[j]
                out.append([(1, b, -a), (-1, b, a), (a, 1, -b), (a, -1, b), (a, b, 1), (-a, b, -1)][face])
    return np.array(out, float)


C = cube(); FACE = np.repeat(np.arange(6), N * N)


def unit(v): return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)


def grid_normals(P):
    """Normales por cara a partir de la rejilla (para cortes y reversos)."""
    n = np.zeros_like(P)
    for f in range(6):
        q = P[f * 64:(f + 1) * 64].reshape(N, N, 3)
        du = np.gradient(q, axis=1); dv = np.gradient(q, axis=0)
        n[f * 64:(f + 1) * 64] = unit(np.cross(du, dv)).reshape(-1, 3)
    return n


def star(comp, center=None):
    c = comp['P'].min(0) * .5 + comp['P'].max(0) * .5 if center is None else np.array(center, float)
    h = (comp['P'].max(0) - comp['P'].min(0)) * .5
    d = unit(np.tan(C * np.pi / 4) * h)
    p, n, miss = cast(comp, np.repeat(c[None], len(d), 0), d)
    return p, n, miss


def axis_solid(comp, a, b, lo=.12, hi=.9):
    """Sólido alargado: rayos que salen de un eje a->b, con extremos redondeados."""
    a, b = np.array(a, float), np.array(b, float); w = unit(b - a)
    u = unit(np.cross([0, 0, 1.0] if abs(w[2]) < .9 else [0, 1.0, 0], w)); v = np.cross(w, u)
    s = np.maximum(np.abs(C[:, 0]), np.abs(C[:, 1]))
    x, y = C[:, 0], C[:, 1]
    dx = x * np.sqrt(np.maximum(0, 1 - y * y / 2)); dy = y * np.sqrt(np.maximum(0, 1 - x * x / 2))
    r = np.hypot(dx, dy) + 1e-12; dx, dy = dx / r, dy / r
    z = (C[:, 2] + 1) / 2
    O = a + (b - a) * (lo + (hi - lo) * z)[:, None]
    radial = dx[:, None] * u + dy[:, None] * v
    cap = np.abs(C[:, 2]) > .999
    ang = np.where(cap, (1 - s) * np.pi / 2, 0)
    d = np.cos(ang)[:, None] * radial + np.sin(ang)[:, None] * (np.sign(C[:, 2])[:, None] * w)
    return cast(comp, O, unit(d))


def shell(comp, center, H, splits, depth):
    """Divide una superficie estrellada en placas curvas con grosor."""
    c = np.array(center, float); H = np.array(H, float); out = []; miss = 0
    axes = [((0, 0, -1), (0, 1, 0), (1, 0, 0)), ((0, 0, 1), (0, 1, 0), (-1, 0, 0)),
            ((1, 0, 0), (0, 0, -1), (0, 1, 0)), ((1, 0, 0), (0, 0, 1), (0, -1, 0)),
            ((1, 0, 0), (0, 1, 0), (0, 0, 1)), ((-1, 0, 0), (0, 1, 0), (0, 0, -1))]
    for f, (U, V, W) in enumerate(axes):
        U, V, W = map(lambda t: np.array(t, float), (U, V, W)); nu, nv = splits[f // 2]
        for iv in range(nv):
            for iu in range(nu):
                uu = -1 + (2 * iu + 1 + C[:, 0]) / nu; vv = -1 + (2 * iv + 1 + C[:, 1]) / nv
                d = np.tan(uu * np.pi / 4)[:, None] * U + np.tan(vv * np.pi / 4)[:, None] * V + W
                d = unit(d * H)
                p, n, m = cast(comp, np.repeat(c[None], len(d), 0), d); miss += m
                k = depth + (1 - depth) * (C[:, 2] + 1) / 2
                q = c + (p - c) * k[:, None]
                g = grid_normals(q); top = FACE == 4
                g[top] = n[top]
                out.append((q, g, unit(W * H)))
    return out, miss


def main(src, dst):
    g, b = load(src); mesh = {}
    for m in g['meshes']:
        mesh[m['name']] = [islands(accessor(g, b, p['attributes']['POSITION']), accessor(g, b, p['attributes']['NORMAL']),
                                   accessor(g, b, p['indices']).reshape(-1, 3).astype(int)) for p in m['primitives']]
    pieces = []; misses = 0
    def add(name, group, q, n):
        c = (q.min(0) + q.max(0)) / 2
        pieces.append(dict(nombre=name, grupo=group, centro=c, P=q - c, N=n))

    head, ear_a, ear_b = mesh['Cabeza'][0]
    pl, m = shell(head, (0, .185, .135), (.75, .52, .585), ((2, 2), (3, 2), (3, 2)), .74); misses += m
    for i, (q, n, _) in enumerate(pl): add(f'cabeza{i}', 'cabeza', q, n)
    for e in sorted((ear_a, ear_b), key=lambda c: c['P'][:, 0].mean()):
        side = 'I' if e['P'][:, 0].mean() < 0 else 'D'
        tip = e['P'][e['P'][:, 1].argmax()]; base = e['P'][e['P'][:, 1] < e['P'][:, 1].min() + .18].mean(0)
        q, n, m = axis_solid(e, base, tip, .1, .93); misses += m; add('oreja' + side, 'cabeza', q, n)

    body = mesh['Cuerpo'][0]; torso = body[0]
    pl, m = shell(torso, (0, -.365, -.11), (.43, .5, .46), ((2, 2), (2, 2), (2, 2)), .62); misses += m
    for i, (q, n, _) in enumerate(pl): add(f'torso{i}', 'torso', q, n)
    kinds = {}
    for c in body[1:]:
        lo, hi = c['P'].min(0), c['P'].max(0); s = 'I' if (lo[0] + hi[0]) < 0 else 'D'
        if hi[2] < .3: k = 'muslo'
        elif lo[2] > .3: k = 'dedo'
        elif hi[1] > -.4: k = 'pata'
        else: k = 'garra'
        kinds.setdefault(k + s, []).append(c)
    for k in ('musloI', 'musloD', 'pataI', 'pataD', 'garraI', 'garraD', 'dedoI', 'dedoD'):
        for i, c in enumerate(sorted(kinds[k], key=lambda c: c['P'][:, 0].mean())):
            q, n, m = star(c); misses += m
            add(k + (str(i) if k.startswith('dedo') else ''), k[:-1] if k.startswith('muslo') else 'pata' + k[-1], q, n)

    # Cola: tubo curvo (29 x 21) en tres tramos + articulaciones y segmentos del rayo
    tail = mesh['Rayo'][0]
    tube = next(c for c in tail if len(c['T']) == 1120)
    ring = tube['P'].reshape(21, 29, 3); nrm = tube['N'].reshape(21, 29, 3); axis = ring[:20].mean(0)
    cuts = [(0, 9), (9, 19), (19, 28)]
    for t, (i0, i1) in enumerate(cuts):
        x, y = C[:, 0], C[:, 1]; dx = x * np.sqrt(np.maximum(0, 1 - y * y / 2)); dy = y * np.sqrt(np.maximum(0, 1 - x * x / 2))
        s = np.maximum(np.abs(x), np.abs(y)); ang = (np.arctan2(dy, dx) / (2 * np.pi)) % 1.0 * 20
        z = np.clip(i0 - .5 + (i1 - i0 + 1.) * (C[:, 2] + 1) / 2, 0, 28)
        zi = np.minimum(z.astype(int), 27); fz = z - zi; ai = ang.astype(int) % 20; fa = ang - ang.astype(int)
        def samp(M): return ((M[ai, zi] * (1 - fa)[:, None] + M[ai + 1, zi] * fa[:, None]) * (1 - fz)[:, None] +
                             (M[ai, zi + 1] * (1 - fa)[:, None] + M[ai + 1, zi + 1] * fa[:, None]) * fz[:, None])
        rim, nn = samp(ring), unit(samp(nrm)); ax = axis[zi] * (1 - fz)[:, None] + axis[zi + 1] * fz[:, None]
        cap = np.abs(C[:, 2]) > .999
        q = np.where(cap[:, None], ax + (rim - ax) * s[:, None], rim); gn = grid_normals(q); gn[~cap] = nn[~cap]
        tw = unit(axis[min(i1, 28)] - axis[i0]);
        for sgn in (1, -1):
            mk = cap & (np.sign(C[:, 2]) == sgn); gn[mk] = tw * sgn
        add(f'cola{t}', 'cola', q, gn)
    balls = sorted([c for c in tail if len(c['T']) == 800], key=lambda c: c['P'][:, 1].mean())
    j1 = balls[0]; rest = balls[1:]; j3 = min(rest, key=lambda c: c['P'][:, 0].mean()); j2 = max(rest, key=lambda c: c['P'][:, 0].mean())
    cen = lambda c: (c['P'].min(0) + c['P'].max(0)) / 2
    tip = cen(min([c for c in tail if len(c['T']) == 400], key=lambda c: -c['P'][:, 1].mean()))
    cyl = [c for c in tail if len(c['T']) == 320]
    def seg(a, b): return min(cyl, key=lambda c: np.linalg.norm(cen(c) - (a + b) / 2))
    order = [('nudo0', j1), ('tramo0', (cen(j1), cen(j2))), ('nudo1', j2), ('tramo1', (cen(j2), cen(j3))), ('nudo2', j3), ('tramo2', (cen(j3), tip))]
    for name, c in order:
        if isinstance(c, dict): q, n, m = star(c)
        else:
            s = seg(*c); merged = s
            # incluye la esfera final para cerrar la punta
            if name == 'tramo2':
                tcap = min([k for k in tail if len(k['T']) == 400], key=lambda k: -k['P'][:, 1].mean())
                merged = dict(P=np.vstack([s['P'], tcap['P']]), N=np.vstack([s['N'], tcap['N']]), T=np.vstack([s['T'], tcap['T'] + len(s['P'])]))
            q, n, m = axis_solid(merged, c[0], c[1], .02, .98)
        misses += m; add(name, 'cola', q, n)

    os.makedirs(dst, exist_ok=True)
    P = np.stack([p['P'] for p in pieces]); Nn = np.stack([p['N'] for p in pieces])
    scale = float(np.abs(P).max() * 1.0001)
    with open(os.path.join(dst, 'zip-piezas.bin'), 'wb') as f:
        f.write(np.round(P / scale * 32767).astype('<i2').tobytes()); f.write(np.round(Nn * 127).astype(np.int8).tobytes())
    meta = dict(n=N, escala=scale, piezas=[dict(nombre=p['nombre'], grupo=p['grupo'], centro=[round(float(x), 5) for x in p['centro']],
                medio=[round(float(x), 4) for x in np.abs(p['P']).max(0)]) for p in pieces])
    json.dump(meta, open(os.path.join(dst, 'zip-piezas.json'), 'w'), separators=(',', ':'))
    # Rostro original (ojos, pupilas y sonrisa) sin alterar
    face = {}
    for nm in ('Ojo_I', 'Ojo_D', 'Sonrisa'):
        me = next(m for m in g['meshes'] if m['name'] == nm)
        for k, p in enumerate(me['primitives']):
            pos = accessor(g, b, p['attributes']['POSITION']); nn = accessor(g, b, p['attributes']['NORMAL']); idx = accessor(g, b, p['indices']).reshape(-1)
            face[nm + ('_pupila' if k else '')] = dict(p=[round(float(x), 4) for x in pos.reshape(-1)], n=[round(float(x), 3) for x in nn.reshape(-1)], i=[int(x) for x in idx])
    json.dump(face, open(os.path.join(dst, 'zip-rostro.json'), 'w'), separators=(',', ':'))
    print('piezas', len(pieces), 'rayos sin impacto', misses, 'escala', round(scale, 3))
    for grp in sorted(set(p['grupo'] for p in pieces)): print('  ', grp, sum(p['grupo'] == grp for p in pieces))
    for fn in ('zip-piezas.bin', 'zip-piezas.json', 'zip-rostro.json'): print('  ', fn, os.path.getsize(os.path.join(dst, fn)) // 1024, 'KB')


if __name__ == '__main__': main(sys.argv[1], sys.argv[2])
