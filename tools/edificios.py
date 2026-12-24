"""Extrae partes del distrito original en un binario compacto. `c` guarda su lugar en el modelo.
Uso: python3 tools/edificios.py recursos/05-ciudad/distrito.glb public/datos edificios restaurante dental estetica taller
     python3 tools/edificios.py recursos/05-ciudad/distrito.glb public/datos distrito tienda distribuidora inmobiliaria Base Plaza Parque Movilidad"""
import json, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from zip_piezas import load, accessor

def main(src, dst, archivo, nombres):
    g, b = load(src); out = []; blob = b''
    mats = [m['name'] for m in g['materials']]
    for nm in nombres:
        me = next(m for m in g['meshes'] if m['name'] == nm); P, N, M, I = [], [], [], []; off = 0
        for p in me['primitives']:
            pos = accessor(g, b, p['attributes']['POSITION']); nor = accessor(g, b, p['attributes']['NORMAL']); idx = accessor(g, b, p['indices']).reshape(-1).astype(int)
            P.append(pos); N.append(nor); M.append(np.full(len(pos), p['material'])); I.append(idx + off); off += len(pos)
        P, N, M, I = np.vstack(P), np.vstack(N), np.concatenate(M), np.concatenate(I)
        c = (P.min(0) + P.max(0)) / 2; c[1] = P[:, 1].min(); P = P - c; e = float(np.abs(P).max() * 1.0001)
        out.append(dict(id=nm, v=len(P), i=len(I), e=round(e, 5), alto=round(float(P[:, 1].max()), 3), ancho=round(float(np.abs(P[:, [0, 2]]).max()), 3), c=[round(float(v), 4) for v in c]))
        for a in (np.round(P / e * 32767).astype('<i2').tobytes(), np.round(N * 127).astype(np.int8).tobytes(), M.astype(np.uint8).tobytes(), I.astype('<u2').tobytes()):
            blob += a + b'\0' * (-len(a) % 4)
    open(os.path.join(dst, archivo + '.bin'), 'wb').write(blob)
    json.dump(dict(materiales=mats, edificios=out), open(os.path.join(dst, archivo + '.json'), 'w'), separators=(',', ':'))
    print(len(blob) // 1024, 'KB', [(o['id'], o['v'], o['i'] // 3, o['alto'], o['ancho']) for o in out], mats)
main(sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4:])
