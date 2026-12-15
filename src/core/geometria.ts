import type { Caja, Cara, Eje, Parte } from './tipos';

export const EJES: Eje[] = ['x', 'y', 'z'];
const TAM: Record<Eje, 'w' | 'h' | 'd'> = { x: 'w', y: 'h', z: 'd' };

export const min = (c: Caja, e: Eje) => c[e];
export const tam = (c: Caja, e: Eje) => c[TAM[e]];
export const max = (c: Caja, e: Eje) => c[e] + c[TAM[e]];
export const campoTam = (e: Eje) => TAM[e];
export const centro = (c: Caja, e: Eje) => c[e] + c[TAM[e]] / 2;

export const redondear = (n: number, paso = 0.1) => Number((Math.round(n / paso) * paso).toFixed(3));

/** Cuánto se enciman dos cajas en un eje (negativo = separación). */
export const traslape = (a: Caja, b: Caja, e: Eje) => Math.min(max(a, e), max(b, e)) - Math.max(a[e], b[e]);

/** Alarga la caja hacia una cara. */
export function extender(c: Caja, cara: Cara, mm: number): Caja {
  const e = cara[0] as Eje;
  const r = { ...c, [TAM[e]]: tam(c, e) + mm };
  if (cara[1] === '-') r[e] = c[e] - mm;
  return r;
}

export function caraVecina(e: Eje, positiva: boolean): Cara {
  return `${e}${positiva ? '+' : '-'}` as Cara;
}

/** Los dos ejes de la cara grande del tablero. `largo` sigue la veta. */
export function ejesPlanos(p: Parte): { largo: Eje; ancho: Eje } {
  const [a, b] = EJES.filter((e) => e !== p.ejeEspesor);
  return p.ejeVeta === b ? { largo: b, ancho: a } : { largo: a, ancho: b };
}

/** Reparte puntos en un tramo respetando margen y separación máxima. */
export function repartir(inicio: number, largo: number, margen: number, separacion: number): number[] {
  if (largo < 2 * Math.min(margen, 15) + 10) return [inicio + largo / 2];
  const m = largo > margen * 2 + 20 ? margen : largo / 4;
  const util = largo - 2 * m;
  const n = Math.max(2, Math.ceil(util / Math.max(separacion, 10) - 1e-6) + 1);
  return Array.from({ length: n }, (_, i) => redondear(inicio + m + (util * i) / (n - 1)));
}
