/** Proyecciones del mueble: ortogonales (frente, lado, arriba) e isométrica. */
import type { Caja, Parte, Proyecto, Punto3 } from '../core/tipos';
import type { Prim } from './dibujo';
import { TINTA, linea, rect, texto } from './dibujo';
import { acabadoDe, ubicarJaladeras } from '../core/accesorios';

export type Vista = 'frente' | 'lado' | 'arriba';
export interface Plano2D { x: number; y: number; w: number; h: number; prof: number }

export function tamVista(m: Proyecto['medidas'], v: Vista) {
  return v === 'frente' ? { w: m.ancho, h: m.alto } : v === 'lado' ? { w: m.profundidad, h: m.alto } : { w: m.ancho, h: m.profundidad };
}

/** Proyecta una caja. Y crece hacia abajo, como en el papel. `prof` mayor = más cerca de quien mira. */
export function proyectar(c: Caja, m: Proyecto['medidas'], v: Vista): Plano2D {
  if (v === 'frente') return { x: c.x, y: m.alto - c.y - c.h, w: c.w, h: c.h, prof: c.z + c.d };
  // Vista desde la derecha: el frente del mueble queda a la izquierda del dibujo.
  if (v === 'lado') return { x: m.profundidad - c.z - c.d, y: m.alto - c.y - c.h, w: c.d, h: c.h, prof: c.x + c.w };
  return { x: c.x, y: c.z, w: c.w, h: c.d, prof: c.y + c.h };
}

const PAPEL: Record<Parte['grupo'], string> = { estructura: '#f5f1e7', frente: '#e9dcc2', cajon: '#e9dcc2' };

export function dibujarOrtogonal(partes: Parte[], p: Proyecto, v: Vista, x0: number, y0: number, esc: number): Prim[] {
  const out: Prim[] = [];
  const pl = partes.filter((a) => a.caja.w > 0 && a.caja.h > 0 && a.caja.d > 0).map((a) => ({ a, r: proyectar(a.caja, p.medidas, v) })).sort((a, b) => a.r.prof - b.r.prof);
  for (const { a, r } of pl) out.push(rect(x0 + r.x * esc, y0 + r.y * esc, r.w * esc, r.h * esc, { relleno: PAPEL[a.grupo], grosor: 0.25 }));
  // Lo que queda oculto se marca con línea punteada.
  pl.forEach(({ a, r }, i) => {
    if (a.grupo === 'cajon' && (v !== 'lado' || a.rol === 'cajon-contrafrente' || a.rol === 'cajon-trasera')) return;
    if (a.rol === 'respaldo' && v === 'frente') return;
    const tapada = pl.slice(i + 1).some(({ r: s }) => s.prof > r.prof - 0.01 && s.x <= r.x + 0.1 && s.y <= r.y + 0.1 && s.x + s.w >= r.x + r.w - 0.1 && s.y + s.h >= r.y + r.h - 0.1);
    if (tapada) out.push(rect(x0 + r.x * esc, y0 + r.y * esc, r.w * esc, r.h * esc, { guion: true, grosor: 0.13, trazo: '#8a9599' }));
  });
  for (const { caja, forma } of ubicarJaladeras(partes, p)) {
    const r = proyectar(caja, p.medidas, v);
    const m = acabadoDe(p);
    if (forma === 'perilla' && v === 'frente') out.push({ t: 'circulo', x: x0 + (r.x + r.w / 2) * esc, y: y0 + (r.y + r.h / 2) * esc, r: (r.w / 2) * esc, relleno: m.medio, trazo: m.oscuro, grosor: 0.2 });
    else out.push(rect(x0 + r.x * esc, y0 + r.y * esc, r.w * esc, r.h * esc, { relleno: m.medio, trazo: m.oscuro, grosor: 0.2 }));
  }
  return out;
}

// ---------- Isométrica ----------
const COS = Math.cos(Math.PI / 6);
const iso = (q: Punto3): [number, number] => [(q.x - q.z) * COS, (q.x + q.z) * 0.5 - q.y];

/** Separa las piezas para la vista explotada. `k` = 0 armado, 1 separado. */
export function explotar(parte: Parte, m: Proyecto['medidas'], k: number): Caja {
  const c = parte.caja;
  if (!k) return c;
  const f = 0.75 * k;
  const frente = parte.rol === 'cajon-frente' || parte.grupo === 'frente' ? 0.75 : parte.grupo === 'cajon' ? 0.35 : 0;
  return {
    ...c,
    x: c.x + (c.x + c.w / 2 - m.ancho / 2) * f,
    y: c.y + (c.y + c.h / 2) * f,
    z: c.z + (c.z + c.d / 2 - m.profundidad / 2) * f + frente * k * m.profundidad,
  };
}

/** Intervalos en las tres direcciones que definen la silueta isométrica. */
const silueta = (c: Caja) => [
  [c.x - c.z - c.d, c.x + c.w - c.z], [c.y - c.x - c.w, c.y + c.h - c.x], [c.y - c.z - c.d, c.y + c.h - c.z],
] as const;

/** Ordena de atrás hacia adelante para pintar sin errores de encime. */
function ordenar<T extends { c: Caja }>(items: T[]): T[] {
  const s = items.map((i) => silueta(i.c));
  const detras: number[][] = items.map(() => []);
  const E = 0.05;
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      if (s[i].some((a, k) => a[1] <= s[j][k][0] + E || s[j][k][1] <= a[0] + E)) continue;
      const a = items[i].c;
      const b = items[j].c;
      // Distancia con signo en cada eje: positiva si `a` está delante de `b`.
      const pares = [[a.x - b.x - b.w, b.x - a.x - a.w], [a.y - b.y - b.h, b.y - a.y - a.h], [a.z - b.z - b.d, b.z - a.z - a.d]];
      const deA = Math.max(...pares.map((q) => q[0]));
      const deB = Math.max(...pares.map((q) => q[1]));
      if (deA >= deB) detras[i].push(j); else detras[j].push(i);
    }
  }
  const r: T[] = [];
  const visto = new Set<number>();
  const visitar = (i: number) => { if (visto.has(i)) return; visto.add(i); detras[i].forEach(visitar); r.push(items[i]); };
  items.forEach((_, i) => visitar(i));
  return r;
}

export function tono(hex: string, f: number): string {
  const n = parseInt(hex.slice(1), 16);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(f > 1 ? v + (255 - v) * (f - 1) : v * f));
  return `#${c.map((v) => Math.min(255, v).toString(16).padStart(2, '0')).join('')}`;
}

export interface OpcionesIso {
  explosion?: number;
  color?: (a: Parte) => string;
  globos?: (a: Parte) => string | undefined;
  grosor?: number;
  /** Dibuja las jaladeras sobre sus frentes. Por omisión, sí. */
  jaladeras?: boolean;
}

/** Vista isométrica ajustada al recuadro (x, y, w, h). */
export function dibujarIso(partes: Parte[], p: Proyecto, x: number, y: number, w: number, h: number, op: OpcionesIso = {}): Prim[] {
  const piezas: { a?: Parte; c: Caja }[] = partes.filter((a) => a.caja.w > 0 && a.caja.h > 0 && a.caja.d > 0).map((a) => ({ a, c: explotar(a, p.medidas, op.explosion ?? 0) }));
  if (op.jaladeras !== false) {
    // La jaladera se mueve junto con su frente en la vista separada.
    for (const j of ubicarJaladeras(partes, p)) {
      const f = piezas.find((q) => q.a?.id === j.parteId);
      if (!f?.a) continue;
      const d = { x: f.c.x - f.a.caja.x, y: f.c.y - f.a.caja.y, z: f.c.z - f.a.caja.z };
      piezas.push({ c: { ...j.caja, x: j.caja.x + d.x, y: j.caja.y + d.y, z: j.caja.z + d.z } });
    }
  }
  const items = ordenar(piezas);
  const metal = acabadoDe(p);
  if (!items.length) return [];
  const esquinas = items.flatMap(({ c }) => [c.x, c.x + c.w].flatMap((X) => [c.y, c.y + c.h].flatMap((Y) => [c.z, c.z + c.d].map((Z) => iso({ x: X, y: Y, z: Z })))));
  const xs = esquinas.map((e) => e[0]);
  const ys = esquinas.map((e) => e[1]);
  const [ax, bx, ay, by] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const esc = Math.min(w / (bx - ax), h / (by - ay));
  const ox = x + (w - (bx - ax) * esc) / 2 - ax * esc;
  const oy = y + (h - (by - ay) * esc) / 2 - ay * esc;
  const pt = (X: number, Y: number, Z: number): [number, number] => { const q = iso({ x: X, y: Y, z: Z }); return [ox + q[0] * esc, oy + q[1] * esc]; };
  const out: Prim[] = [];
  for (const { a, c } of items) {
    const base = !a ? metal.medio : op.color?.(a) ?? p.materiales.find((m) => m.id === a.materialId)?.color ?? '#dddddd';
    const [X, Y, Z] = [c.x + c.w, c.y + c.h, c.z + c.d];
    const cara = (pts: [number, number][], f: number) => out.push({ t: 'poli', pts, relleno: tono(base, f), trazo: a ? TINTA : metal.oscuro, grosor: a ? op.grosor ?? 0.15 : 0.1 });
    cara([pt(c.x, Y, c.z), pt(X, Y, c.z), pt(X, Y, Z), pt(c.x, Y, Z)], 1.35);
    cara([pt(c.x, c.y, Z), pt(X, c.y, Z), pt(X, Y, Z), pt(c.x, Y, Z)], 1.12);
    cara([pt(X, c.y, c.z), pt(X, Y, c.z), pt(X, Y, Z), pt(X, c.y, Z)], 0.88);
  }
  if (op.globos) {
    const puestos: [number, number][] = [];
    items.forEach(({ a, c }, i) => {
      if (!a) return;
      const s = op.globos!(a);
      if (!s) return;
      const delante = items.slice(i + 1).map((q) => silueta(q.c));
      const libre = (q: Punto3) => !delante.some((d) => [q.x - q.z, q.y - q.x, q.y - q.z].every((v, k) => v > d[k][0] && v < d[k][1]));
      const candidatos: Punto3[] = [];
      for (const f of [0.5, 0.3, 0.7, 0.15, 0.85]) for (const g of [0.5, 0.3, 0.7, 0.12, 0.88]) {
        candidatos.push(
          { x: c.x + c.w * f, y: c.y + c.h * g, z: c.z + c.d },
          { x: c.x + c.w, y: c.y + c.h * g, z: c.z + c.d * f },
          { x: c.x + c.w * f, y: c.y + c.h, z: c.z + c.d * g },
        );
      }
      const lugar = candidatos.filter(libre).map((q) => pt(q.x, q.y, q.z)).find((q) => puestos.every((o) => Math.hypot(o[0] - q[0], o[1] - q[1]) > 5.5));
      if (!lugar) return;
      puestos.push(lugar);
      out.push({ t: 'circulo', x: lugar[0], y: lugar[1], r: 2.5, relleno: '#ffffff', trazo: TINTA, grosor: 0.25 });
      out.push(texto(lugar[0], lugar[1] + 1, s, s.length > 1 ? 2.4 : 2.9, { ancla: 'middle', negrita: true }));
    });
  }
  return out;
}

export { linea };
