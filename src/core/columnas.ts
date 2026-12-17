/**
 * Armado por columnas: describe el frente del mueble como columnas con filas
 * (cajón, puerta o espacio abierto) y genera las divisiones, repisas y frentes.
 * Función pura: recibe un proyecto y devuelve uno nuevo.
 */
import type { Pieza, Proyecto } from './tipos';
import { agregarPieza, materialInicial } from './editar';
import { resolver } from './resolver';

export type TipoFila = 'cajon' | 'puerta' | 'abierto';

export interface Fila {
  tipo: TipoFila;
  /** Alto libre de la fila en mm; ausente = se reparte. */
  alto?: number;
  /** Solo en filas abiertas: repisas móviles dentro de la fila. */
  repisas?: number;
}

export interface Columna {
  /** Ancho libre de la columna en mm; ausente = se reparte. */
  ancho?: number;
  /** De arriba hacia abajo. */
  filas: Fila[];
}

export interface Armado { columnas: Columna[] }

export const NOMBRES_FILA: Record<TipoFila, string> = { cajon: 'Cajón', puerta: 'Puerta', abierto: 'Abierto' };

/** Las piezas que el armado reemplaza. Lo demás (marco, respaldo, zoclo, patas, travesaños) se queda. */
const REEMPLAZA = new Set<Pieza['tipo']>(['division', 'repisa', 'puerta', 'cajon']);

export const ARMADOS_RAPIDOS: { nombre: string; armado: Armado }[] = [
  { nombre: '4 cajones', armado: { columnas: [{ filas: [{ tipo: 'cajon' }, { tipo: 'cajon' }, { tipo: 'cajon' }, { tipo: 'cajon' }] }] } },
  { nombre: '2 cajones | 1 cajón', armado: { columnas: [{ filas: [{ tipo: 'cajon' }, { tipo: 'cajon' }] }, { filas: [{ tipo: 'cajon' }] }] } },
  { nombre: '3 cajones | puerta', armado: { columnas: [{ filas: [{ tipo: 'cajon' }, { tipo: 'cajon' }, { tipo: 'cajon' }] }, { filas: [{ tipo: 'puerta' }] }] } },
  { nombre: 'Puerta | puerta', armado: { columnas: [{ filas: [{ tipo: 'puerta' }] }, { filas: [{ tipo: 'puerta' }] }] } },
  { nombre: 'Cajón sobre puerta', armado: { columnas: [{ filas: [{ tipo: 'cajon', alto: 150 }, { tipo: 'puerta' }] }] } },
  { nombre: 'Cajones | abierto | cajones', armado: { columnas: [{ filas: [{ tipo: 'cajon' }, { tipo: 'cajon' }] }, { filas: [{ tipo: 'abierto', repisas: 1 }] }, { filas: [{ tipo: 'cajon' }, { tipo: 'cajon' }] }] } },
];

export interface Medidas {
  /** Ancho libre real de cada columna. */
  anchos: number[];
  /** Alto libre real de cada fila, por columna. */
  altos: number[][];
  avisos: string[];
}

/** Interior libre del mueble con solo su marco: entre costados, base y cubierta. */
function interior(p: Proyecto) {
  const marco = { ...p, piezas: p.piezas.filter((q) => !REEMPLAZA.has(q.tipo) && q.tipo !== 'travesano') };
  const { partes } = resolver(marco);
  const { ancho: W, alto: H } = p.medidas;
  const izq = partes.filter((a) => a.rol === 'costado' && a.caja.x < W / 2).map((a) => a.caja.x + a.caja.w);
  const der = partes.filter((a) => a.rol === 'costado' && a.caja.x >= W / 2).map((a) => a.caja.x);
  const base = partes.find((a) => a.rol === 'base')?.caja;
  const cub = partes.find((a) => a.rol === 'cubierta')?.caja;
  return { x0: izq.length ? Math.max(...izq) : 0, x1: der.length ? Math.min(...der) : W, y0: base ? base.y + base.h : 0, y1: cub ? cub.y : H };
}

/** Lleva una fila a otra con repisa fija entre ellas, salvo dos cajones seguidos. */
const separadas = (a: Fila, b: Fila) => !(a.tipo === 'cajon' && b.tipo === 'cajon');

/** Reparte `total` entre valores fijos y automáticos. */
function repartir(fijos: (number | undefined)[], total: number): number[] {
  const usado = fijos.reduce<number>((s, v) => s + (v ?? 0), 0);
  const autos = fijos.filter((v) => v === undefined).length;
  const libre = autos ? (total - usado) / autos : 0;
  return fijos.map((v) => v ?? libre);
}

export function medirArmado(p: Proyecto, armado: Armado): Medidas & { caja: ReturnType<typeof interior>; division: number; repisa: number } {
  const caja = interior(p);
  const division = materialInicial(p, 'division').espesor;
  const repisa = materialInicial(p, 'repisa').espesor;
  const avisos: string[] = [];
  const n = armado.columnas.length;
  const libreW = caja.x1 - caja.x0 - (n - 1) * division;
  const anchos = repartir(armado.columnas.map((c) => c.ancho), libreW);
  if (anchos.some((w) => w < 80)) avisos.push('Alguna columna queda de menos de 8 cm. Reduce los anchos fijos o quita una columna.');
  const altos = armado.columnas.map((c, i) => {
    const repisas = c.filas.slice(1).filter((f, k) => separadas(c.filas[k], f)).length;
    const r = repartir(c.filas.map((f) => f.alto), caja.y1 - caja.y0 - repisas * repisa);
    if (r.some((h) => h < 60)) avisos.push(`En la columna ${i + 1} alguna fila queda de menos de 6 cm.`);
    return r;
  });
  return { anchos, altos, avisos, caja, division, repisa };
}

/**
 * Reemplaza divisiones, repisas, puertas y cajones por los del armado.
 * Las medidas fijas de la fila se guardan en las piezas, así siguen fijas al cambiar el mueble.
 */
export function aplicarArmado(p: Proyecto, armado: Armado): Proyecto {
  const { ancho: W, alto: H } = p.medidas;
  const m = medirArmado(p, armado);
  const { caja } = m;
  const travesanos = p.piezas.filter((q) => q.tipo === 'travesano');
  // Las piezas nuevas usan el material de las que había, si había.
  const base: Proyecto = { ...p, armado, piezas: p.piezas.filter((q) => !REEMPLAZA.has(q.tipo) && q.tipo !== 'travesano') };
  const previas = (t: Pieza['tipo']) => p.piezas.findLast((q) => q.tipo === t);
  let r: Proyecto = { ...base, piezas: [...base.piezas, ...(['division', 'repisa', 'puerta', 'cajon'] as const).flatMap((t) => (previas(t) ? [{ ...previas(t)!, id: `molde-${t}`, nombre: '' }] : []))] };
  const moldes = r.piezas.filter((q) => q.id.startsWith('molde-')).map((q) => q.id);
  const nueva = (tipo: Pieza['tipo'], u: number, v: number, extra: Partial<Pieza> = {}) => {
    const e = agregarPieza(r, tipo, u, v);
    r = { ...e.proyecto, piezas: e.proyecto.piezas.map((q) => (q.id === e.piezaId ? { ...q, ancla: { u, v }, fijo: {}, ...extra } : q)) };
  };

  // Divisiones entre columnas, de piso a cubierta.
  let x = caja.x0;
  const centros: number[] = [];
  m.anchos.forEach((w, i) => {
    centros.push(x + w / 2);
    x += w;
    if (i < m.anchos.length - 1) { nueva('division', (x + m.division / 2) / W, 0.5); x += m.division; }
  });

  // Filas de cada columna, de arriba hacia abajo.
  armado.columnas.forEach((col, i) => {
    const u = centros[i] / W;
    const ancho = m.anchos[i];
    let tope = caja.y1;
    col.filas.forEach((f, k) => {
      const h = m.altos[i][k];
      const y0 = tope - h;
      const medio = (y0 + h / 2) / H;
      if (f.tipo === 'cajon') nueva('cajon', u, medio, f.alto !== undefined ? { fijo: { h: Math.max(60, f.alto) } } : {});
      else if (f.tipo === 'puerta') {
        nueva('puerta', u, medio, { hojas: ancho > p.reglas.anchoMaxPuerta ? 2 : 1, abre: centros[i] < W / 2 ? 'izq' : 'der' });
      } else {
        const n = Math.max(0, Math.min(10, Math.round(f.repisas ?? 0)));
        for (let j = 1; j <= n; j++) nueva('repisa', u, (y0 + (h * j) / (n + 1)) / H, { fija: false });
      }
      const sig = col.filas[k + 1];
      if (sig && separadas(f, sig)) {
        // Repisa fija bajo la fila: su cara de arriba queda donde termina la fila.
        nueva('repisa', u, (y0 - m.repisa / 2) / H, { fija: true });
        tope = y0 - m.repisa;
      } else tope = y0;
    });
  });
  return { ...r, piezas: [...r.piezas.filter((q) => !moldes.includes(q.id)), ...travesanos] };
}

/** Un armado inicial que se parece a lo que ya tiene el mueble. */
/** Acepta solo un armado bien formado, por ejemplo al abrir un archivo. */
export function leerArmado(d: unknown): Armado | undefined {
  const a = d as Armado | undefined;
  const num = (n: unknown) => n === undefined || (typeof n === 'number' && Number.isFinite(n) && n > 0);
  if (!a || !Array.isArray(a.columnas) || !a.columnas.length || a.columnas.length > 8) return undefined;
  const ok = a.columnas.every((c) => c && num(c.ancho) && Array.isArray(c.filas) && c.filas.length > 0 && c.filas.length <= 12
    && c.filas.every((f) => f && ['cajon', 'puerta', 'abierto'].includes(f.tipo) && num(f.alto) && (f.repisas === undefined || (Number.isInteger(f.repisas) && f.repisas >= 0 && f.repisas <= 10))));
  return ok ? { columnas: a.columnas.map((c) => ({ ancho: c.ancho, filas: c.filas.map((f) => ({ tipo: f.tipo, alto: f.alto, repisas: f.repisas })) })) } : undefined;
}

export function armadoInicial(p: Proyecto): Armado {
  if (p.armado?.columnas.length) return structuredClone(p.armado);
  const frentes = p.piezas.filter((q) => q.tipo === 'cajon' || q.tipo === 'puerta').sort((a, b) => b.ancla.v - a.ancla.v);
  if (!frentes.length || p.piezas.some((q) => q.tipo === 'division')) return structuredClone(ARMADOS_RAPIDOS[1].armado);
  return { columnas: [{ filas: frentes.map((q) => ({ tipo: q.tipo === 'cajon' ? 'cajon' : 'puerta' })) }] };
}
