import { ESPACIOS } from '../espacios/registro';
import type { Contexto, Control } from '../espacios/tipos';
import type { Tramo } from '../motor/espacio';
import type { Mundo } from '../motor/mundo';

interface Dep { mundo(): Mundo | null; calma(): boolean; irA(h: string): void; apuntar(id: string, t: string): void; medir(): void; raiz(id: string): HTMLElement | null; tramo(n: string): Tramo }

/** Trae cada espacio cuando hace falta: primero su página, después su escena 3D. */
export class Espacios {
  private controles = new Map<string, Control>();
  private vistas = new Map<string, Promise<void>>();
  private escenas = new Map<string, Promise<void>>();
  constructor(private d: Dep) {}

  private una(mapa: Map<string, Promise<void>>, id: string, hacer: () => Promise<void>) {
    let p = mapa.get(id);
    if (!p) { p = hacer().catch((e) => { mapa.delete(id); console.info(`Yupeed: «${id}» no terminó de cargar.`, e); }); mapa.set(id, p); }
    return p;
  }
  private contexto(id: string): Contexto {
    const d = this.d;
    return {
      escena: <T,>() => (d.mundo()?.escenaDe(id) ?? null) as T | null,
      get calma() { return d.calma(); },
      zip: (g) => d.mundo()?.reaccionar(g),
      golpe: (f = 0.6) => { const w = d.mundo(); if (w && !d.calma()) w.suelo.golpe(w.zip.grupo.position.x, w.zip.grupo.position.z, f); },
      irA: d.irA, medir: d.medir, tramo: d.tramo, apuntar: (t) => d.apuntar(id, t),
    };
  }
  traer(id: string): Promise<unknown> {
    const def = ESPACIOS[id], w = this.d.mundo();
    if (!def) return Promise.resolve();
    const v = def.vista ? this.una(this.vistas, id, async () => {
      const { iniciar } = await def.vista!(), raiz = this.d.raiz(id);
      if (raiz) this.controles.set(id, iniciar(raiz, this.contexto(id)) ?? {});
    }) : null;
    const e = w && !w.tiene(id) ? this.una(this.escenas, id, async () => w.preparar(id, (await def.escena()).default)) : null;
    return Promise.all([v, e]);
  }
  listo(id: string) { const def = ESPACIOS[id], w = this.d.mundo(); return !def || ((!def.vista || this.controles.has(id)) && (!w || w.tiene(id))); }
  entrar(id: string, ancla: string) { this.controles.get(id)?.alEntrar?.(ancla); }
  salir(id: string) { this.controles.get(id)?.alSalir?.(); }
  calma(c: boolean) { this.controles.forEach((x) => x.alCambiarCalma?.(c)); }
  desplazar(id: string) { this.controles.get(id)?.alDesplazar?.(); }
  cuadro(id: string, dt: number) { this.controles.get(id)?.cuadro?.(dt); }
}
