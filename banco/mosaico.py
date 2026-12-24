"""Une capturas en una lámina: python3 banco/mosaico.py salida.png alto_fila ancho_total a.png b.png ..."""
import sys
from PIL import Image

sal, alto, ancho = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
filas, x, y = [], 0, 0
for f in sys.argv[4:]:
    i = Image.open(f).convert('RGB')
    i = i.resize((max(1, int(i.width * alto / i.height)), alto), Image.LANCZOS)
    if x and x + i.width > ancho:
        x, y = 0, y + alto + 6
    filas.append((i, x, y))
    x += i.width + 6
W = Image.new('RGB', (ancho, y + alto), (90, 90, 90))
for i, x, y in filas:
    W.paste(i, (x, y))
W.save(sal)
print(W.size)
