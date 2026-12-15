/** Operaciones de edición. Cada una recibe un proyecto y devuelve uno nuevo. */
import type { Pieza, Proyecto, TipoPieza } from './tipos';
import { buscarHueco, resolver } from './resolver';
import { NOMBRES_TIPO } from './valores';

export function nuevoId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

const UNICAS: TipoPieza[] = ['cubierta', 'base', 'respaldo', 'zoclo', 'patas', 'faldones'];

function nombreLibre(p: Proyecto, tipo: TipoPieza, izq?: boolean): string {
  if (tipo === 'costado') return izq ? 'Costado izquierdo' : 'Costado derecho';
  if (UNICAS.includes(tipo)) return NOMBRES_TIPO[tipo];
  const usados = new Set(p.piezas.map((q) => q.nombre));
  for (let n = 1; ; n++) if (!usados.has(`${NOMBRES_TIPO[tipo]} ${n}`)) return `${NOMBRES_TIPO[tipo]} ${n}`;
}

const masCercano = (lista: number[], meta: number) => lista.reduce((m, e) => (Math.abs(e - meta) < Math.abs(m - meta) ? e : m), lista[0]);

/** Material inicial: el de la última pieza parecida; si no hay, el primero de la biblioteca. */
export function materialInicial(p: Proyecto, tipo: TipoPieza): { materialId: string; espesor: number } {
  const igual = p.piezas.findLast((q) => q.tipo === tipo);
  if (igual) return { materialId: igual.materialId, espesor: igual.espesor };
  if (tipo === 'patas' || tipo === 'faldones') {
    const m = p.materiales.find((x) => x.tipo === 'macizo' && x.espesores.length);
    if (m) return { materialId: m.id, espesor: tipo === 'patas' ? Math.max(...m.espesores) : Math.min(...m.espesores) };
  }
  if (tipo === 'respaldo') {
    const delgado = p.materiales.filter((m) => m.tipo === 'tablero' && m.espesores.length).sort((a, b) => Math.min(...a.espesores) - Math.min(...b.espesores))[0];
    if (delgado) return { materialId: delgado.id, espesor: Math.min(...delgado.espesores) };
  }
  const cuerpo = p.piezas.find((q) => ['costado', 'cubierta', 'base'].includes(q.tipo));
  if (cuerpo) return { materialId: cuerpo.materialId, espesor: cuerpo.espesor };
  const m = p.materiales.find((x) => x.tipo === 'tablero' && x.espesores.length) ?? p.materiales[0];
  return { materialId: m?.id ?? '', espesor: m ? masCercano(m.espesores, 16) ?? 16 : 16 };
}

function ajustar(p: Proyecto, tipo: TipoPieza, ancla: Pieza['ancla']): Pieza['ancla'] {
  const paso = p.cuadricula > 0 ? p.cuadricula : 1;
  const limitar = (n: number) => Math.max(0, Math.min(1, n));
  const snap = (f: number, total: number) => Math.round((f * total) / paso) * paso / total;
  return {
    u: limitar(tipo === 'division' ? snap(ancla.u, p.medidas.ancho) : ancla.u),
    v: limitar(tipo === 'repisa' || tipo === 'travesano' ? snap(ancla.v, p.medidas.alto) : ancla.v),
  };
}

export interface Edicion { proyecto: Proyecto; piezaId?: string; nota?: string }

/** Agrega una pieza en el punto (u, v) de la vista de frente. */
export function agregarPieza(p: Proyecto, tipo: TipoPieza, u: number, v: number, id = nuevoId()): Edicion {
  let t = tipo;
  let nota: string | undefined;
  if (UNICAS.includes(t)) {
    const ya = p.piezas.find((q) => q.tipo === t);
    if (ya) {
      const extra = t === 'cubierta' || t === 'base' ? ' Para otro nivel usa una repisa.' : '';
      return { proyecto: p, piezaId: ya.id, nota: `El mueble ya tiene ${NOMBRES_TIPO[t].toLowerCase()}. La seleccioné para que la ajustes.${extra}` };
    }
  }
  let ancla = { u, v };
  let izq = u < 0.5;
  if (t === 'costado') {
    const hay = (lado: boolean) => p.piezas.some((q) => q.tipo === 'costado' && (q.ancla.u < 0.5) === lado);
    if (hay(izq) && !hay(!izq)) izq = !izq;
    else if (hay(izq)) { t = 'division'; nota = 'Ya están los dos costados, así que agregué una división.'; }
    if (t === 'costado') ancla = { u: izq ? 0 : 1, v: 0.5 };
  }
  const pieza: Pieza = {
    id, tipo: t, nombre: nombreLibre(p, t, izq), ...materialInicial(p, t), ancla: ajustar(p, t, ancla), fijo: {},
  };
  if (t === 'travesano') pieza.ubicacion = 'atras';
  if (t === 'puerta' || t === 'cajon') {
    const { partes } = resolver(p);
    const { ancho, alto, profundidad } = p.medidas;
    const h = buscarHueco(partes, ancla.u * ancho, ancla.v * alto, { x: 0, y: 0, z: 0, w: ancho, h: alto, d: profundidad });
    if (t === 'puerta') {
      pieza.hojas = h.x1 - h.x0 > p.reglas.anchoMaxPuerta ? 2 : 1;
      pieza.abre = 'izq';
    } else {
      const previo = p.piezas.findLast((q) => q.tipo === 'cajon');
      const caja = p.materiales.find((m) => m.id === 'triplay-pino') ?? p.materiales.find((m) => m.tipo === 'tablero');
      const fondo = materialInicial({ ...p, piezas: [] }, 'respaldo');
      pieza.caja = previo?.caja ? { ...previo.caja, corredera: undefined } : {
        materialId: caja?.id ?? pieza.materialId, espesor: caja ? masCercano(caja.espesores, 12) : pieza.espesor,
        fondoMaterialId: fondo.materialId, fondoEspesor: fondo.espesor,
      };
      if (!previo || previo.fijo.h !== undefined) pieza.fijo.h = Math.min(p.reglas.alturaFrenteCajon, Math.max(60, h.y1 - h.y0));
    }
  }
  return { proyecto: { ...p, piezas: [...p.piezas, pieza] }, piezaId: id, nota };
}

export const MOVIBLES: TipoPieza[] = ['repisa', 'division', 'travesano', 'cajon', 'puerta'];

/** Mueve una pieza arrastrada en la vista de frente. */
export function moverPieza(p: Proyecto, id: string, u: number, v: number): Proyecto {
  return cambiarPieza(p, id, (q) => {
    const fijo = { ...q.fijo };
    if (q.tipo === 'division') delete fijo.x;
    if (q.tipo === 'repisa' || q.tipo === 'travesano' || q.tipo === 'cajon' || q.tipo === 'puerta') delete fijo.y;
    return { ...q, ancla: ajustar(p, q.tipo, { u, v }), fijo };
  });
}

export function cambiarPieza(p: Proyecto, id: string, f: (q: Pieza) => Pieza): Proyecto {
  return { ...p, piezas: p.piezas.map((q) => (q.id === id ? f(q) : q)) };
}

export const quitarPieza = (p: Proyecto, id: string): Proyecto => ({ ...p, piezas: p.piezas.filter((q) => q.id !== id) });

export function duplicarPieza(p: Proyecto, id: string): Edicion {
  const q = p.piezas.find((x) => x.id === id);
  if (!q) return { proyecto: p };
  if (!MOVIBLES.includes(q.tipo)) return { proyecto: p, piezaId: id, nota: `${q.nombre} no se puede duplicar: el mueble solo lleva esa.` };
  const copia: Pieza = { ...structuredClone(q), id: nuevoId(), nombre: nombreLibre(p, q.tipo) };
  if (q.tipo === 'division') { copia.ancla.u = Math.min(0.95, q.ancla.u + 0.15); delete copia.fijo.x; }
  else { copia.ancla.v = q.ancla.v > 0.25 ? q.ancla.v - 0.15 : q.ancla.v + 0.15; delete copia.fijo.y; }
  return { proyecto: { ...p, piezas: [...p.piezas, copia] }, piezaId: copia.id };
}

/** Quita la altura fija de todos los cajones del mueble para que el hueco se reparta igual. */
export const repartirCajones = (p: Proyecto): Proyecto => ({
  ...p, piezas: p.piezas.map((q) => (q.tipo === 'cajon' ? { ...q, fijo: { ...q.fijo, h: undefined, y: undefined } } : q)),
});
