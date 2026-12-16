import type { Contacto, Modelo, Parte, Proyecto } from './tipos';
import type { Corte } from './cortes';
import { metrosCanto } from './cortes';
import { repartir } from './geometria';
import { formatear } from './unidades';
import { CATEGORIAS, bisagraDe, categoriaDe, jaladeraDe } from './accesorios';

export interface Herraje { nombre: string; cantidad: number; unidad: string; uso: string; /** Agregado a mano por el carpintero. */ manual?: boolean }

export function bisagrasPorPuerta(alto: number, p: Proyecto): number {
  const r = p.reglas;
  return alto <= r.bisagras2 ? 2 : alto <= r.bisagras3 ? 3 : alto <= r.bisagras4 ? 4 : 5;
}

/** Puntos de fijación en todo el contorno de un respaldo o fondo. */
export function fijacionesContorno(ancho: number, alto: number, p: Proyecto): number {
  const { separacionRespaldo: s } = p.reglas;
  return 2 * repartir(0, ancho, 20, s).length + 2 * Math.max(0, repartir(0, alto, 20, s).length - 2);
}

export class Conteo {
  private mapa = new Map<string, Herraje>();
  sumar(nombre: string, cantidad: number, uso: string, unidad = 'pza') {
    if (cantidad <= 0) return;
    const h = this.mapa.get(nombre);
    if (h) {
      h.cantidad += cantidad;
      if (!h.uso.split(', ').includes(uso)) h.uso += `, ${uso}`;
    } else this.mapa.set(nombre, { nombre, cantidad, unidad, uso });
  }
  lista() { return [...this.mapa.values()]; }
}

export function sumarUniones(conteo: Conteo, contactos: Contacto[], p: Proyecto, uso: string) {
  for (const c of contactos) {
    const u = p.uniones.find((x) => x.id === c.unionId);
    u?.porPunto.forEach((h) => conteo.sumar(h.nombre, h.cantidad * c.puntos.length, uso));
  }
}

export const TORNILLO_RESPALDO = 'Tornillo para respaldo 3.5 × 16 mm';
export const CLAVO_FONDO = 'Clavo o grapa para fondo de cajón';

export const nombreCorredera = (largo: number, p: Proyecto) => `Par de correderas de ${formatear(largo, p.unidad)} ${p.unidad}`;

export function calcularHerrajes(modelo: Modelo, cortes: Corte[], p: Proyecto): Herraje[] {
  const c = new Conteo();
  const { partes, contactos } = modelo;
  const esCajon = (x: Contacto) => partes.find((q) => q.id === x.a)?.grupo === 'cajon';
  sumarUniones(c, contactos.filter((x) => !esCajon(x)), p, 'estructura');
  sumarUniones(c, contactos.filter(esCajon), p, 'cajones');

  const de = (rol: Parte['rol']) => partes.filter((q) => q.rol === rol);
  if (p.reglas.respaldo !== 'ranura') {
    for (const r of de('respaldo')) c.sumar(TORNILLO_RESPALDO, fijacionesContorno(r.caja.w, r.caja.h, p), 'respaldo');
  }
  if (p.reglas.fondoCajon === 'sobrepuesto') {
    for (const f of de('cajon-fondo')) c.sumar(CLAVO_FONDO, fijacionesContorno(f.caja.w, f.caja.d, p), 'fondos de cajón');
  }
  for (const q of p.piezas.filter((x) => x.tipo === 'cajon')) {
    c.sumar(nombreCorredera(modelo.correderas[q.id], p), 1, 'cajones', 'par');
    c.sumar('Tornillo para corredera', p.reglas.tornillosPorCorredera, 'correderas');
    c.sumar('Tornillo para fijar frente de cajón', 4, 'frentes de cajón');
    sumarJaladera(c, p, q.id, 'cajones');
  }
  for (const d of de('puerta')) {
    const n = bisagrasPorPuerta(d.caja.h, p);
    const q = p.piezas.find((x) => x.id === d.piezaId);
    c.sumar(bisagraDe(p, q).nombre, n, 'puertas');
    c.sumar('Tornillo para bisagra', n * p.reglas.tornillosPorBisagra, 'bisagras');
    sumarJaladera(c, p, d.piezaId, 'puertas');
  }
  c.sumar('Soporte para repisa', 4 * partes.filter((q) => q.movil).length, 'repisas móviles');
  const canto = metrosCanto(cortes);
  if (canto > 0) c.sumar(`Cubrecanto de ${formatear(p.reglas.canto, 'mm')} mm`, Math.ceil(canto * 1.1 * 10) / 10, 'orillas visibles (incluye 10 % extra)', 'm');
  const pega = contactos.some((x) => p.uniones.find((u) => u.id === x.unionId)?.pegamento);
  if (pega) c.sumar('Pegamento para madera', 1, 'uniones pegadas', 'envase');
  const lista = c.lista();
  for (const x of p.accesorios ?? []) {
    const previo = lista.find((h) => h.nombre === x.nombre && h.unidad === x.unidad);
    const uso = x.uso.trim() || 'agregado por ti';
    if (previo) { previo.cantidad += x.cantidad; previo.uso += `; ${uso}`; previo.manual = true; } else lista.push({ nombre: x.nombre, cantidad: x.cantidad, unidad: x.unidad, uso, manual: true });
  }
  // Ordena por tipo de herraje, como se acomodan en la tienda.
  const orden = (h: Herraje) => CATEGORIAS.findIndex((k) => k.id === categoriaDe(h.nombre));
  return lista.map((h, i) => ({ h, i })).sort((x, y) => orden(x.h) - orden(y.h) || x.i - y.i).map((x) => x.h);
}

/** Suma la jaladera de una puerta o cajón, si lleva. Lo que va por metro no se cuenta solo. */
export function sumarJaladera(c: Conteo, p: Proyecto, piezaId: string, uso: string, n = 1) {
  const j = jaladeraDe(p, p.piezas.find((x) => x.id === piezaId));
  if (j && j.unidad === 'pza') c.sumar(j.nombre, n, uso);
}
