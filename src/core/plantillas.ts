/** Puntos de partida para proyectos nuevos, incluido el buró de ejemplo. */
import type { Material, Pieza, Proyecto, Reglas, TipoPieza, Union, Unidad } from './tipos';
import { MATERIALES_INICIALES, NOMBRES_TIPO, REGLAS_INICIALES, UNIONES_INICIALES } from './valores';
import { nuevoId } from './editar';
import { aplicarArmado, leerArmado, type Armado } from './columnas';

/** Preferencias del taller que se copian a cada proyecto nuevo. */
export interface Taller { reglas: Reglas; materiales: Material[]; uniones: Union[]; unidad: Unidad; papel: 'carta' | 'a4' }

export const tallerInicial = (): Taller => structuredClone({
  reglas: REGLAS_INICIALES, materiales: MATERIALES_INICIALES, uniones: UNIONES_INICIALES, unidad: 'mm', papel: 'carta',
});

interface Plantilla {
  id: string;
  nombre: string;
  detalle: string;
  medidas: Proyecto['medidas'];
  reglas?: Partial<Reglas>;
  piezas: (t: Taller) => Pieza[];
  /** Si se da, los frentes y divisiones salen del armado por columnas. */
  armado?: Armado;
}

type Extra = Partial<Omit<Pieza, 'ancla'>> & { u?: number; v?: number };

/** Usa el material pedido si sigue en la biblioteca del taller; si no, el más parecido. */
function material(t: Taller, id: string, espesor: number) {
  const m = t.materiales.find((x) => x.id === id) ?? t.materiales.find((x) => x.tipo === 'tablero') ?? t.materiales[0];
  if (!m) return { materialId: '', espesor };
  return { materialId: m.id, espesor: m.espesores.includes(espesor) || !m.espesores.length ? espesor : m.espesores.reduce((a, e) => (Math.abs(e - espesor) < Math.abs(a - espesor) ? e : a)) };
}

function fabrica(t: Taller, cuerpo: [string, number]) {
  const cuenta: Partial<Record<TipoPieza, number>> = {};
  return (tipo: TipoPieza, { u = 0.5, v = 0.5, ...extra }: Extra = {}): Pieza => {
    const n = (cuenta[tipo] = (cuenta[tipo] ?? 0) + 1);
    const numerada = ['division', 'repisa', 'puerta', 'cajon', 'travesano'].includes(tipo);
    const mat = tipo === 'respaldo' ? material(t, 'mdf', 3) : material(t, ...cuerpo);
    const p: Pieza = { id: nuevoId(), tipo, nombre: numerada ? `${NOMBRES_TIPO[tipo]} ${n}` : NOMBRES_TIPO[tipo], ...mat, ancla: { u, v }, fijo: {}, ...extra };
    if (tipo === 'costado') p.nombre = u < 0.5 ? 'Costado izquierdo' : 'Costado derecho';
    if (tipo === 'cajon') {
      const c = material(t, 'triplay-pino', 12);
      const f = material(t, 'mdf', 3);
      p.caja = { ...c, fondoMaterialId: f.materialId, fondoEspesor: f.espesor };
    }
    return p;
  };
}

export const PLANTILLAS: Plantilla[] = [
  {
    id: 'buro', nombre: 'Buró', detalle: 'Un cajón y espacio abierto', medidas: { ancho: 500, alto: 600, profundidad: 400 },
    piezas: (t) => {
      const n = fabrica(t, ['mel-nogal', 16]);
      return [n('costado', { u: 0 }), n('costado', { u: 1 }), n('cubierta', { v: 1 }), n('base', { v: 0 }), n('respaldo'), n('cajon', { v: 0.8, fijo: { h: 180 } })];
    },
  },
  {
    id: 'cajonera', nombre: 'Cajonera', detalle: 'Cuatro cajones iguales', medidas: { ancho: 800, alto: 900, profundidad: 450 },
    piezas: (t) => {
      const n = fabrica(t, ['mel-nogal', 16]);
      return [n('costado', { u: 0 }), n('costado', { u: 1 }), n('cubierta', { v: 1 }), n('zoclo', { v: 0 }), n('base', { v: 0 }), n('respaldo'),
        n('cajon', { v: 0.85 }), n('cajon', { v: 0.65 }), n('cajon', { v: 0.4 }), n('cajon', { v: 0.2 })];
    },
  },
  {
    id: 'cajonera-doble', nombre: 'Cajonera doble', detalle: 'Dos columnas: dos cajones y uno alto', medidas: { ancho: 900, alto: 800, profundidad: 450 },
    armado: { columnas: [{ filas: [{ tipo: 'cajon' }, { tipo: 'cajon' }] }, { filas: [{ tipo: 'cajon' }] }] },
    piezas: (t) => {
      const n = fabrica(t, ['mel-nogal', 16]);
      return [n('costado', { u: 0 }), n('costado', { u: 1 }), n('cubierta', { v: 1 }), n('zoclo', { v: 0 }), n('base', { v: 0 }), n('respaldo'), n('cajon', { v: 0.5 })];
    },
  },
  {
    id: 'mesa', nombre: 'Mesa', detalle: 'Cuatro patas y faldones', medidas: { ancho: 1200, alto: 750, profundidad: 700 },
    reglas: { vueloFrente: 30, vueloLados: 30 },
    piezas: (t) => {
      const n = fabrica(t, ['triplay-pino', 18]);
      return [n('patas', material(t, 'pino-macizo', 70)), n('faldones', material(t, 'pino-macizo', 19)), n('cubierta', { v: 1 })];
    },
  },
  {
    id: 'escritorio', nombre: 'Escritorio', detalle: 'Tres cajones a un lado', medidas: { ancho: 1200, alto: 750, profundidad: 600 },
    piezas: (t) => {
      const n = fabrica(t, ['mel-blanca', 16]);
      return [n('costado', { u: 0 }), n('costado', { u: 1 }), n('cubierta', { v: 1 }), n('division', { u: 0.65 }),
        n('travesano', { u: 0.3, v: 0.75, ubicacion: 'atras', fijo: { h: 300 } }), n('travesano', { u: 0.85, v: 0.75, ubicacion: 'atras', fijo: { h: 300 } }),
        n('cajon', { u: 0.85, v: 0.9, fijo: { h: 180 } }), n('cajon', { u: 0.85, v: 0.7, fijo: { h: 180 } }), n('cajon', { u: 0.85, v: 0.55, fijo: { h: 180 } })];
    },
  },
  {
    id: 'closet', nombre: 'Clóset', detalle: 'Dos puertas, maletero y repisas', medidas: { ancho: 1200, alto: 2200, profundidad: 550 },
    piezas: (t) => {
      const n = fabrica(t, ['mel-blanca', 16]);
      return [n('costado', { u: 0 }), n('costado', { u: 1 }), n('cubierta', { v: 1 }), n('zoclo', { v: 0 }), n('base', { v: 0 }), n('division', { u: 0.5 }), n('respaldo'),
        n('repisa', { u: 0.25, v: 0.82 }), n('repisa', { u: 0.25, v: 0.64 }), n('repisa', { u: 0.25, v: 0.46 }), n('repisa', { u: 0.25, v: 0.28 }), n('repisa', { u: 0.75, v: 0.82 }),
        n('puerta', { u: 0.25, hojas: 1, abre: 'izq' }), n('puerta', { u: 0.75, hojas: 1, abre: 'der' })];
    },
  },
  {
    id: 'cocina', nombre: 'Mueble de cocina', detalle: 'Gabinete inferior de dos puertas', medidas: { ancho: 800, alto: 900, profundidad: 600 },
    reglas: { alturaZoclo: 100 },
    piezas: (t) => {
      const n = fabrica(t, ['mel-blanca', 16]);
      return [n('costado', { u: 0 }), n('costado', { u: 1 }), n('cubierta', { v: 1 }), n('zoclo', { v: 0 }), n('base', { v: 0 }), n('respaldo'),
        n('repisa', { v: 0.55 }), n('puerta', { hojas: 2 })];
    },
  },
  {
    id: 'librero', nombre: 'Librero', detalle: 'Repisas fijas y móviles', medidas: { ancho: 800, alto: 1800, profundidad: 300 },
    piezas: (t) => {
      const n = fabrica(t, ['triplay-pino', 18]);
      return [n('costado', { u: 0 }), n('costado', { u: 1 }), n('cubierta', { v: 1 }), n('zoclo', { v: 0 }), n('base', { v: 0 }), n('respaldo'),
        n('repisa', { v: 0.5, fija: true }), n('repisa', { v: 0.76 }), n('repisa', { v: 0.27 })];
    },
  },
  { id: 'vacio', nombre: 'Desde cero', detalle: 'Un espacio vacío', medidas: { ancho: 600, alto: 700, profundidad: 400 }, piezas: () => [] },
];

export function crearProyecto(plantillaId: string, nombre?: string, taller: Taller = tallerInicial(), medidas?: Proyecto['medidas']): Proyecto {
  const base = PLANTILLAS.find((x) => x.id === plantillaId) ?? PLANTILLAS.at(-1)!;
  const t = structuredClone(taller);
  const ahora = Date.now();
  const p: Proyecto = {
    version: 1, id: nuevoId(), nombre: nombre?.trim() || (base.id === 'vacio' ? 'Mueble sin nombre' : base.nombre), tipoMueble: base.nombre,
    medidas: { ...(medidas ?? base.medidas) }, unidad: t.unidad, cuadricula: 10, papel: t.papel,
    unionId: t.uniones[0]?.id ?? 'tornillo', unionCajonId: t.uniones.find((x) => x.id === 'tope')?.id ?? t.uniones[0]?.id ?? 'tope',
    reglas: { ...t.reglas, ...base.reglas }, materiales: t.materiales, uniones: t.uniones, piezas: base.piezas(t), creado: ahora, modificado: ahora,
  };
  return base.armado ? aplicarArmado(p, base.armado) : p;
}

/** Comprueba que un archivo importado sea un proyecto de la app y completa lo que falte. */
export function leerProyecto(dato: unknown): Proyecto {
  const d = dato as Partial<Proyecto> | null;
  const num = (n: unknown) => typeof n === 'number' && Number.isFinite(n) && n > 0;
  if (!d || d.version !== 1 || !d.medidas || !num(d.medidas.ancho) || !num(d.medidas.alto) || !num(d.medidas.profundidad)
    || !Array.isArray(d.piezas) || !Array.isArray(d.materiales)
    || !d.piezas.every((q) => q && typeof q.id === 'string' && q.tipo in NOMBRES_TIPO && num(q.espesor) && q.ancla && q.fijo)) {
    throw new Error('El archivo no es un proyecto de Escuadra o está dañado.');
  }
  const base = crearProyecto('vacio');
  const accesorios = Array.isArray(d.accesorios)
    ? d.accesorios.filter((x) => x && typeof x.nombre === 'string' && x.nombre.trim() && typeof x.cantidad === 'number' && Number.isFinite(x.cantidad) && x.cantidad > 0)
      .map((x) => ({ id: typeof x.id === 'string' ? x.id : Math.random().toString(36).slice(2, 10), catalogoId: typeof x.catalogoId === 'string' ? x.catalogoId : undefined, nombre: x.nombre.trim(), categoria: typeof x.categoria === 'string' ? x.categoria : 'otros', cantidad: x.cantidad, unidad: typeof x.unidad === 'string' && x.unidad ? x.unidad : 'pza', uso: typeof x.uso === 'string' ? x.uso : '' }))
    : undefined;
  return { ...base, ...d, reglas: { ...base.reglas, ...d.reglas }, uniones: d.uniones?.length ? d.uniones : base.uniones, accesorios, armado: leerArmado(d.armado) } as Proyecto;
}
