"""Une tramos con un fundido corto: python3 banco/montar.py salida.mp4 a.mp4 b.mp4 ..."""
import subprocess
import sys

sal, tramos, F = sys.argv[1], sys.argv[2:], 0.3
dur = [float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', t])) for t in tramos]
filtro, previo, t = [], '0:v', dur[0]
for i in range(1, len(tramos)):
    filtro.append(f'[{previo}][{i}:v]xfade=transition=fade:duration={F}:offset={t - F:.3f}[v{i}]')
    previo, t = f'v{i}', t + dur[i] - F
orden = ['ffmpeg', '-y', '-loglevel', 'error']
for x in tramos:
    orden += ['-i', x]
orden += ['-filter_complex', ';'.join(filtro), '-map', f'[{previo}]', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '21', '-preset', 'medium', '-movflags', '+faststart', sal]
subprocess.check_call(orden)
print(sal, f'{t:.1f} s')
