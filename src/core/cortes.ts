/** Lista de cortes: agrupa tableros iguales y les asigna una letra. */
import type { Eje, Parte, Proyecto } from './tipos';
import { ejesPlanos, redondear, tam } from './geometria';

export interface Corte {
  codigo: string;
  nombre: string;
  cantidad: number;
  /** En material con veta, el largo corre a lo largo de la veta. */
  largo: number;
  ancho: number;
  espesor: number;
  materialId: string;
  veta: boolean;
  /** cantos con cubrecanto: cuántos largos y cuántos anchos */
  cantoLargo: number;
  cantoAncho: number;
  partes: string[];
}

const ORDEN = ['costado', 'cubierta', 'base', 'division', 'repisa', 'zoclo', 'travesano', 'pata', 'faldon', 'respaldo', 'puerta', 'cajon-frente', 'cajon-lateral', 'cajon-contrafrente', 'cajon-trasera', 'cajon-fondo'];

export function letra(i: number): string {
  return i < 26 ? String.fromCharCode(65 + i) : letra(Math.floor(i / 26) - 1) + letra(i % 26);
}

/** Orientación de corte de una parte: qué eje es el largo y cuál el ancho. */
export function orientacion(parte: Parte, veta: boolean): { largo: Eje; ancho: Eje } {
  const e = ejesPlanos(parte);
  return !veta && tam(parte.caja, e.ancho) > tam(parte.caja, e.largo) ? { largo: e.ancho, ancho: e.largo } : e;
}

export function medidasCorte(parte: Parte, p: Proyecto) {
  const mat = p.materiales.find((m) => m.id === parte.materialId);
  const veta = mat?.veta ?? false;
  const e = orientacion(parte, veta);
  const cantos = mat?.tipo === 'macizo' ? [] : parte.cantos;
  // Un canto en la cara X corre a lo largo del otro eje.
  const cantoAncho = cantos.filter((c) => c[0] === e.largo).length;
  const cantoLargo = cantos.filter((c) => c[0] === e.ancho).length;
  const resta = p.reglas.descontarCanto ? p.reglas.canto : 0;
  return {
    largo: redondear(tam(parte.caja, e.largo) - cantoAncho * resta),
    ancho: redondear(tam(parte.caja, e.ancho) - cantoLargo * resta),
    cantoLargo, cantoAncho, veta,
  };
}

/** "Frente de cajón 1" y "Frente de cajón 2" → "Frente de cajón" */
function nombreComun(nombres: string[]): string {
  const limpios = [...new Set(nombres.map((n) => n.replace(/\s+\d+$/, '')
    .replace(/ (izquierd[oa]|derech[oa]|izq\.|der\.)(?= |$)/i, '').replace(/^(Pata|Faldón) .*$/, '$1')))];
  if (nombres.length === 1) return nombres[0];
  return limpios.length <= 3 ? limpios.join(' / ') : `${limpios.slice(0, 2).join(' / ')} y otras`;
}

export function calcularCortes(partes: Parte[], p: Proyecto): Corte[] {
  const grupos = new Map<string, Corte & { nombres: string[] }>();
  const ordenadas = [...partes].sort((a, b) => ORDEN.indexOf(a.rol) - ORDEN.indexOf(b.rol));
  for (const parte of ordenadas) {
    const m = medidasCorte(parte, p);
    const clave = [parte.materialId, parte.espesor, m.largo, m.ancho, m.cantoLargo, m.cantoAncho].join('|');
    const g = grupos.get(clave);
    if (g) { g.cantidad++; g.partes.push(parte.id); g.nombres.push(parte.nombre); }
    else grupos.set(clave, { ...m, codigo: '', nombre: '', cantidad: 1, espesor: parte.espesor, materialId: parte.materialId, partes: [parte.id], nombres: [parte.nombre] });
  }
  return [...grupos.values()].map(({ nombres, ...c }, i) => ({ ...c, codigo: letra(i), nombre: nombreComun(nombres) }));
}

export const codigoDe = (cortes: Corte[], parteId: string) => cortes.find((c) => c.partes.includes(parteId))?.codigo ?? '?';

export const metrosCanto = (cortes: Corte[]) =>
  cortes.reduce((s, c) => s + c.cantidad * (c.cantoLargo * c.largo + c.cantoAncho * c.ancho), 0) / 1000;
