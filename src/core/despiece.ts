/**
 * Acomodo de piezas en hojas comerciales.
 * Heurística de guillotina (todos los cortes cruzan de lado a lado, como en
 * una sierra de banco o seccionadora). Prueba varias estrategias y se queda
 * con la mejor: buen aprovechamiento, pero no garantiza el óptimo matemático.
 */
import type { Proyecto } from './tipos';
import type { Corte } from './cortes';

export interface Colocada { codigo: string; nombre: string; x: number; y: number; largo: number; ancho: number; girada: boolean }
export interface Rect { x: number; y: number; w: number; h: number }
export interface HojaCorte { colocadas: Colocada[]; sobrantes: Rect[] }
export interface GrupoDespiece {
  materialId: string;
  espesor: number;
  largo: number;
  ancho: number;
  hojas: HojaCorte[];
  /** 0 a 1: área de piezas entre área de hojas usadas */
  aprovechamiento: number;
  noCaben: Corte[];
}

interface Item { codigo: string; nombre: string; w: number; h: number; gira: boolean }
interface Candidato { hoja: HojaTrabajo; i: number; w: number; h: number; girada: boolean; puntos: number }
interface HojaTrabajo { libres: Rect[]; colocadas: Colocada[] }

const ORDENES: ((a: Item, b: Item) => number)[] = [
  (a, b) => b.w * b.h - a.w * a.h,
  (a, b) => Math.max(b.w, b.h) - Math.max(a.w, a.h) || b.w * b.h - a.w * a.h,
  (a, b) => b.h - a.h || b.w - a.w,
  (a, b) => b.w - a.w || b.h - a.h,
];
type Corta = 'menor' | 'mayor' | 'x' | 'y';
const DIVISIONES: Corta[] = ['menor', 'mayor', 'x', 'y'];

function acomodar(items: Item[], W: number, H: number, kerf: number, margen: number, corta: Corta): HojaTrabajo[] {
  const hojas: HojaTrabajo[] = [];
  for (const it of items) {
    const opciones = it.gira && it.w !== it.h ? [[it.w, it.h, false], [it.h, it.w, true]] as const : [[it.w, it.h, false]] as const;
    let mejor = null as Candidato | null;
    const buscar = (hoja: HojaTrabajo) => hoja.libres.forEach((r, i) => {
      for (const [w, h, girada] of opciones) {
        if (w > r.w + 1e-6 || h > r.h + 1e-6) continue;
        const puntos = Math.min(r.w - w, r.h - h);
        if (!mejor || puntos < mejor.puntos) mejor = { hoja, i, w, h, girada, puntos };
      }
    });
    for (const hoja of hojas) { buscar(hoja); if (mejor) break; }
    if (!mejor) {
      const nueva: HojaTrabajo = { libres: [{ x: margen, y: margen, w: W, h: H }], colocadas: [] };
      hojas.push(nueva);
      buscar(nueva);
    }
    const { hoja, i, w, h, girada } = mejor!;
    const r = hoja.libres.splice(i, 1)[0];
    hoja.colocadas.push({ codigo: it.codigo, nombre: it.nombre, x: r.x, y: r.y, largo: w, ancho: h, girada });
    const dx = r.w - w - kerf;
    const dy = r.h - h - kerf;
    // Corte vertical completo (x) u horizontal completo (y) primero
    const vertical = corta === 'x' || (corta === 'menor' && dx < dy) || (corta === 'mayor' && dx >= dy);
    const derecha: Rect = { x: r.x + w + kerf, y: r.y, w: dx, h: vertical ? r.h : h };
    const abajo: Rect = { x: r.x, y: r.y + h + kerf, w: vertical ? w : r.w, h: dy };
    for (const s of [derecha, abajo]) if (s.w > 5 && s.h > 5) hoja.libres.push(s);
  }
  return hojas;
}

export function calcularDespiece(cortes: Corte[], p: Proyecto): GrupoDespiece[] {
  const grupos = new Map<string, Corte[]>();
  for (const c of cortes) {
    if (p.materiales.find((m) => m.id === c.materialId)?.tipo !== 'tablero') continue;
    const k = `${c.materialId}|${c.espesor}`;
    grupos.set(k, [...(grupos.get(k) ?? []), c]);
  }
  return [...grupos.values()].map((lista) => {
    const { materialId, espesor } = lista[0];
    const mat = p.materiales.find((m) => m.id === materialId)!;
    const { largo, ancho } = mat.hoja;
    const m = p.reglas.refilado;
    const W = largo - 2 * m;
    const H = ancho - 2 * m;
    const cabe = (c: Corte) => c.largo > 0 && c.ancho > 0
      && ((c.largo <= W && c.ancho <= H) || (!mat.veta && c.ancho <= W && c.largo <= H));
    const items = lista.filter(cabe).flatMap((c) => Array.from({ length: c.cantidad }, (): Item => ({
      codigo: c.codigo, nombre: c.nombre, w: c.largo, h: c.ancho, gira: !mat.veta,
    })));
    let mejor: HojaTrabajo[] = [];
    let mejorSobrante = -1;
    for (const orden of ORDENES) {
      const ordenados = [...items].sort(orden);
      for (const corta of DIVISIONES) {
        const hojas = acomodar(ordenados, W, H, p.reglas.kerf, m, corta);
        const sobrante = Math.max(0, ...(hojas.at(-1)?.libres ?? []).map((r) => r.w * r.h));
        if (mejorSobrante < 0 || hojas.length < mejor.length || (hojas.length === mejor.length && sobrante > mejorSobrante)) {
          mejor = hojas;
          mejorSobrante = sobrante;
        }
      }
    }
    const area = items.reduce((s, i) => s + i.w * i.h, 0);
    return {
      materialId, espesor, largo, ancho,
      hojas: mejor.map((h) => ({ colocadas: h.colocadas, sobrantes: h.libres.filter((r) => r.w >= 150 && r.h >= 150) })),
      aprovechamiento: mejor.length ? area / (mejor.length * largo * ancho) : 0,
      noCaben: lista.filter((c) => !cabe(c)),
    };
  });
}
