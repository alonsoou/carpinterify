/**
 * Motor de dimensiones: convierte las piezas que coloca el carpintero en
 * tableros con medidas exactas. Función pura, sin interfaz.
 *
 * Orden de cálculo:
 *   1. marco (costados, cubierta, base, zoclo, patas)
 *   2. interior fijo (divisiones, repisas fijas, travesaños), en el orden en que se agregó
 *   3. repisas móviles   4. respaldo   5. puertas y cajones   6. uniones
 */
import type { Aviso, Caja, Cara, Eje, Modelo, Parte, Pieza, Proyecto, RolParte } from './tipos';
import { redondear, campoTam } from './geometria';
import { aplicarEmbutidos, detectarContactos } from './uniones';
import { formatear } from './unidades';

const CANTOS_INICIALES: Partial<Record<RolParte, Cara[]>> = {
  costado: ['z+'],
  cubierta: ['z+', 'x-', 'x+'],
  base: ['z+'],
  division: ['z+'],
  repisa: ['z+'],
  travesano: ['y-'],
  faldon: ['y-'],
  puerta: ['x-', 'x+', 'y-', 'y+'],
  'cajon-frente': ['x-', 'x+', 'y-', 'y+'],
  'cajon-lateral': ['y+'],
  'cajon-contrafrente': ['y+'],
  'cajon-trasera': ['y+'],
};

/** Piezas que limitan un hueco de lado a lado y de arriba a abajo. */
const VERTICALES = new Set<RolParte>(['costado', 'division', 'pata']);
const HORIZONTALES = new Set<RolParte>(['cubierta', 'base', 'repisa', 'travesano', 'faldon']);
const PERIMETRO = new Set<RolParte>(['costado', 'cubierta', 'base', 'pata', 'faldon']);

export interface Hueco {
  x0: number; x1: number; y0: number; y1: number;
  izq?: Parte; der?: Parte; inf?: Parte; sup?: Parte;
}

/** Busca el hueco libre que rodea a un punto de la vista de frente. */
export function buscarHueco(partes: Parte[], px: number, py: number, limites: Caja, zFrente?: number): Hueco {
  const h: Hueco = { x0: limites.x, x1: limites.x + limites.w, y0: limites.y, y1: limites.y + limites.h };
  const alcanza = (p: Parte) => zFrente === undefined || p.caja.z + p.caja.d >= zFrente - 30;
  for (const p of partes) {
    const c = p.caja;
    if (p.movil || !VERTICALES.has(p.rol) || py <= c.y || py >= c.y + c.h) continue;
    const medio = c.x + c.w / 2;
    if (medio <= px && (c.x + c.w > h.x0 || !h.izq)) { h.x0 = c.x + c.w; h.izq = p; }
    if (medio > px && (c.x < h.x1 || !h.der)) { h.x1 = c.x; h.der = p; }
  }
  for (const p of partes) {
    const c = p.caja;
    if (p.movil || !HORIZONTALES.has(p.rol) || !alcanza(p) || px <= c.x || px >= c.x + c.w) continue;
    const medio = c.y + c.h / 2;
    if (medio <= py && (c.y + c.h > h.y0 || !h.inf)) { h.y0 = c.y + c.h; h.inf = p; }
    if (medio > py && (c.y < h.y1 || !h.sup)) { h.y1 = c.y; h.sup = p; }
  }
  return h;
}

function aplicarFijo(c: Caja, fijo: Partial<Caja>, ejeEspesor: Eje): Caja {
  const r = { ...c };
  for (const k of ['x', 'y', 'z', 'w', 'h', 'd'] as const) {
    if (k === campoTam(ejeEspesor)) continue; // el espesor lo define el material
    const v = fijo[k];
    if (v !== undefined && Number.isFinite(v)) r[k] = v;
  }
  return r;
}

const limpiar = (c: Caja): Caja => ({
  x: redondear(c.x), y: redondear(c.y), z: redondear(c.z),
  w: redondear(c.w), h: redondear(c.h), d: redondear(c.d),
});

export function resolver(p: Proyecto): Modelo {
  const { ancho: W, alto: H, profundidad: D } = p.medidas;
  const R = p.reglas;
  const partes: Parte[] = [];
  const problemas: Aviso[] = [];
  const correderas: Record<string, number> = {};
  const de = (t: Pieza['tipo']) => p.piezas.filter((q) => q.tipo === t);

  const agregar = (
    q: Pieza, rol: RolParte, caja: Caja, ejeEspesor: Eje, ejeVeta: Eje,
    extra: Partial<Parte> = {}, sufijo = '',
  ): Parte => {
    const otro = (['x', 'y', 'z'] as Eje[]).find((e) => e !== ejeEspesor && e !== ejeVeta)!;
    const propia = extra.grupo !== 'cajon' || rol === 'cajon-frente';
    const parte: Parte = {
      id: sufijo ? `${q.id}:${sufijo}` : q.id, piezaId: q.id, rol, grupo: 'estructura', nombre: q.nombre,
      caja: limpiar(caja), ejeEspesor, ejeVeta: propia && q.girarVeta ? otro : ejeVeta,
      materialId: q.materialId, espesor: q.espesor,
      cantos: propia && q.cantos ? q.cantos : CANTOS_INICIALES[rol] ?? [],
      ...extra,
    };
    partes.push(parte);
    return parte;
  };

  // ---------- 1. Marco ----------
  const cub = de('cubierta')[0];
  const bas = de('base')[0];
  const res = de('respaldo')[0];
  const zoc = de('zoclo')[0];
  const pat = de('patas')[0];
  const cubSobre = !!cub && (R.cubierta === 'sobre' || !!pat);
  const baseDebajo = !!bas && R.base === 'debajo' && !pat;
  const interiores = R.frentes === 'interior';
  const espFrentes = Math.max(0, ...p.piezas.filter((q) => q.tipo === 'puerta' || q.tipo === 'cajon').map((q) => q.espesor));

  const vl = cubSobre ? R.vueloLados : 0;
  const vf = cubSobre ? R.vueloFrente : 0;
  const x0 = vl;
  const x1 = W - vl;
  /** plano donde termina el cuerpo del mueble; delante van los frentes sobrepuestos */
  const zFrente = D - vf - (interiores ? 0 : espFrentes);
  const zAtras = res && R.respaldo === 'sobrepuesto' ? res.espesor : 0;
  const zInterior = !res ? 0 : R.respaldo === 'ranura' ? R.distRanura + res.espesor : res.espesor;
  const yTapa = cubSobre ? H - cub.espesor : H;
  const ySuelo = zoc ? zoc.fijo.h ?? R.alturaZoclo : 0;
  const yCostado = baseDebajo ? ySuelo + bas.espesor : 0;

  let xi0 = x0;
  let xi1 = x1;
  for (const q of de('costado')) {
    const izq = q.ancla.u < 0.5;
    const c = agregar(q, 'costado', aplicarFijo(
      { x: izq ? x0 : x1 - q.espesor, y: yCostado, z: zAtras, w: q.espesor, h: yTapa - yCostado, d: zFrente - zAtras }, q.fijo, 'x',
    ), 'x', 'y').caja;
    if (izq) xi0 = Math.max(xi0, c.x + c.w); else xi1 = Math.min(xi1, c.x);
  }
  if (pat) {
    const e = pat.espesor;
    const alto = pat.fijo.h ?? yTapa;
    const lados: [string, string, number, number][] = [
      ['fi', 'frente izquierda', x0, zFrente - e], ['fd', 'frente derecha', x1 - e, zFrente - e],
      ['ai', 'atrás izquierda', x0, vf], ['ad', 'atrás derecha', x1 - e, vf],
    ];
    for (const [s, donde, x, z] of lados) {
      agregar(pat, 'pata', { x, y: 0, z, w: e, h: alto, d: e }, 'x', 'y', { nombre: `Pata ${donde}`, cantos: [] }, s);
    }
  }
  for (const q of de('cubierta')) {
    agregar(q, 'cubierta', aplicarFijo(cubSobre
      ? { x: 0, y: H - q.espesor, z: 0, w: W, h: q.espesor, d: D }
      : { x: xi0, y: H - q.espesor, z: zAtras, w: xi1 - xi0, h: q.espesor, d: zFrente - zAtras }, q.fijo, 'y'), 'y', 'x');
  }
  for (const q of de('base')) {
    agregar(q, 'base', aplicarFijo(baseDebajo
      ? { x: x0, y: ySuelo, z: zAtras, w: x1 - x0, h: q.espesor, d: zFrente - zAtras }
      : { x: xi0, y: ySuelo, z: zAtras, w: xi1 - xi0, h: q.espesor, d: zFrente - zAtras }, q.fijo, 'y'), 'y', 'x');
  }
  for (const q of de('zoclo')) {
    agregar(q, 'zoclo', aplicarFijo(
      { x: baseDebajo ? x0 : xi0, y: 0, z: zFrente - R.remetidoZoclo - q.espesor, w: baseDebajo ? x1 - x0 : xi1 - xi0, h: ySuelo, d: q.espesor }, q.fijo, 'z'), 'z', 'x');
  }
  for (const q of de('faldones')) {
    const ep = pat ? pat.espesor : 0;
    const medio = (ep - q.espesor) / 2;
    const alto = q.fijo.h ?? R.altoFaldon;
    const y = yTapa - alto;
    const ancho = x1 - x0 - 2 * ep;
    const fondo = zFrente - vf - 2 * ep;
    const e = q.espesor;
    agregar(q, 'faldon', { x: x0 + ep, y, z: zFrente - ep + medio, w: ancho, h: alto, d: e }, 'z', 'x', { nombre: 'Faldón del frente' }, 'f');
    agregar(q, 'faldon', { x: x0 + ep, y, z: vf + medio, w: ancho, h: alto, d: e }, 'z', 'x', { nombre: 'Faldón de atrás' }, 'a');
    agregar(q, 'faldon', { x: x0 + medio, y, z: vf + ep, w: e, h: alto, d: fondo }, 'x', 'z', { nombre: 'Faldón izquierdo' }, 'i');
    agregar(q, 'faldon', { x: x1 - medio - e, y, z: vf + ep, w: e, h: alto, d: fondo }, 'x', 'z', { nombre: 'Faldón derecho' }, 'd');
  }

  const cajaBase = partes.find((q) => q.rol === 'base')?.caja;
  const cajaCub = partes.find((q) => q.rol === 'cubierta')?.caja;
  const yi0 = cajaBase ? cajaBase.y + cajaBase.h : 0;
  const yi1 = cajaCub ? cajaCub.y : yTapa;
  const limites: Caja = { x: x0, y: 0, z: 0, w: x1 - x0, h: yTapa, d: D };
  const acotar = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

  // ---------- 2. Interior fijo ----------
  const huecoDe = (q: Pieza, zf?: number) => buscarHueco(
    partes, acotar(q.ancla.u * W, xi0 + 1, xi1 - 1), acotar(q.ancla.v * H, yi0 + 1, yi1 - 1), limites, zf,
  );
  for (const q of p.piezas) {
    const e = q.espesor;
    if (q.tipo === 'division') {
      const h = huecoDe(q);
      const x = acotar(redondear(q.ancla.u * W - e / 2, 0.5), xi0, xi1 - e);
      agregar(q, 'division', aplicarFijo({ x, y: h.y0, z: zInterior, w: e, h: h.y1 - h.y0, d: zFrente - zInterior }, q.fijo, 'x'), 'x', 'y');
    } else if (q.tipo === 'repisa' && q.fija) {
      const h = huecoDe(q);
      const y = acotar(redondear(q.ancla.v * H - e / 2, 0.5), yi0, yi1 - e);
      agregar(q, 'repisa', aplicarFijo({ x: h.x0, y, z: zInterior, w: h.x1 - h.x0, h: e, d: zFrente - zInterior }, q.fijo, 'y'), 'y', 'x');
    } else if (q.tipo === 'travesano') {
      const h = huecoDe(q);
      const alto = q.fijo.h ?? R.altoFaldon;
      const y = acotar(redondear(q.ancla.v * H - alto / 2, 0.5), yi0, yi1 - alto);
      const z = q.ubicacion === 'atras' ? zInterior : zFrente - e;
      agregar(q, 'travesano', aplicarFijo({ x: h.x0, y, z, w: h.x1 - h.x0, h: alto, d: e }, q.fijo, 'z'), 'z', 'x');
    }
  }

  // ---------- 3. Repisas móviles ----------
  for (const q of p.piezas) {
    if (q.tipo !== 'repisa' || q.fija) continue;
    const h = huecoDe(q);
    const g = R.holguraRepisaMovil;
    const y = acotar(redondear(q.ancla.v * H - q.espesor / 2, 0.5), yi0, yi1 - q.espesor);
    const frente = zFrente - R.remetidoRepisaMovil - (interiores ? espFrentes : 0);
    agregar(q, 'repisa', aplicarFijo(
      { x: h.x0 + g, y, z: zInterior, w: h.x1 - h.x0 - 2 * g, h: q.espesor, d: frente - zInterior }, q.fijo, 'y',
    ), 'y', 'x', { movil: true });
  }

  // ---------- 4. Respaldo ----------
  for (const q of de('respaldo')) {
    const e = q.espesor;
    let c: Caja;
    if (R.respaldo === 'sobrepuesto') {
      const y = cajaBase ? cajaBase.y : 0;
      c = { x: x0, y, z: 0, w: x1 - x0, h: yTapa - y, d: e };
    } else {
      const entra = R.respaldo === 'ranura' ? R.profRanura - R.holguraRanura : 0;
      const izq = partes.some((a) => a.rol === 'costado' && a.caja.x < W / 2) ? entra : 0;
      const der = partes.some((a) => a.rol === 'costado' && a.caja.x > W / 2) ? entra : 0;
      const inf = cajaBase ? entra : 0;
      const sup = cajaCub ? entra : 0;
      c = { x: xi0 - izq, y: yi0 - inf, z: R.respaldo === 'ranura' ? R.distRanura : 0, w: xi1 - xi0 + izq + der, h: yi1 - yi0 + inf + sup, d: e };
    }
    agregar(q, 'respaldo', aplicarFijo(c, q.fijo, 'z'), 'z', 'y');
  }

  // ---------- 5. Puertas y cajones ----------
  const g = R.holguraFrentes;
  const ge = R.holguraEntreFrentes;
  const grupos = new Map<string, { hueco: Hueco; items: Pieza[] }>();
  for (const q of p.piezas) {
    if (q.tipo !== 'puerta' && q.tipo !== 'cajon') continue;
    const hueco = huecoDe(q, zFrente);
    const clave = [hueco.x0, hueco.x1, hueco.y0, hueco.y1].join('|');
    const grupo = grupos.get(clave);
    if (grupo) grupo.items.push(q); else grupos.set(clave, { hueco, items: [q] });
  }
  /** Hasta dónde puede llegar un frente en un lado del hueco. `s` = sentido hacia afuera. */
  const limite = (cara: number, vecino: Parte | undefined, eje: 'x' | 'y', s: 1 | -1, libre: number): number => {
    if (!vecino) return libre - s * g;
    if (interiores || vecino.caja.z + vecino.caja.d > zFrente + 0.5) return cara - s * g;
    const c = vecino.caja;
    const grosor = eje === 'x' ? c.w : c.h;
    return PERIMETRO.has(vecino.rol) ? cara + s * (grosor - g) : cara + s * (grosor / 2 - ge / 2);
  };

  for (const { hueco, items } of grupos.values()) {
    const fx0 = limite(hueco.x0, hueco.izq, 'x', -1, x0);
    const fx1 = limite(hueco.x1, hueco.der, 'x', 1, x1);
    const fy0 = limite(hueco.y0, hueco.inf, 'y', -1, 0);
    const fy1 = limite(hueco.y1, hueco.sup, 'y', 1, yTapa);
    const orden = [...items].sort((a, b) => b.ancla.v - a.ancla.v);
    const autos = orden.filter((q) => q.fijo.h === undefined).length;
    const ocupado = orden.reduce((s, q) => s + (q.fijo.h ?? 0), 0) + ge * (orden.length - 1);
    const repartido = autos ? Math.floor(((fy1 - fy0 - ocupado) / autos) * 10) / 10 : 0;
    const colocados = new Map<string, { y: number; h: number }>();
    const medioHueco = (hueco.y0 + hueco.y1) / 2 / H;
    const arriba = autos ? orden : orden.filter((q) => q.ancla.v >= medioHueco);
    const abajo = autos ? [] : orden.filter((q) => q.ancla.v < medioHueco).reverse();
    let cursor = fy1;
    for (const q of arriba) {
      const h = q.fijo.h ?? repartido;
      colocados.set(q.id, { y: cursor - h, h });
      cursor -= h + ge;
    }
    cursor = fy0;
    for (const q of abajo) {
      colocados.set(q.id, { y: cursor, h: q.fijo.h! });
      cursor += q.fijo.h! + ge;
    }

    for (const q of orden) {
      const { y, h } = colocados.get(q.id)!;
      const e = q.espesor;
      const z = interiores ? zFrente - e : zFrente;
      const f = aplicarFijo({ x: fx0, y, z, w: fx1 - fx0, h, d: e }, q.fijo, 'z');
      if (q.tipo === 'puerta') {
        if (q.hojas === 2) {
          const w = (f.w - ge) / 2;
          agregar(q, 'puerta', { ...f, w }, 'z', 'y', { grupo: 'frente', nombre: `${q.nombre} izquierda` }, 'izq');
          agregar(q, 'puerta', { ...f, x: f.x + w + ge, w }, 'z', 'y', { grupo: 'frente', nombre: `${q.nombre} derecha` }, 'der');
        } else {
          agregar(q, 'puerta', f, 'z', 'y', { grupo: 'frente' });
        }
        continue;
      }
      // Cajón: frente + caja
      agregar(q, 'cajon-frente', f, 'z', 'x', { grupo: 'cajon', nombre: `Frente de ${q.nombre.toLowerCase()}` }, 'frente');
      const k = q.caja ?? { materialId: q.materialId, espesor: q.espesor, fondoMaterialId: q.materialId, fondoEspesor: q.espesor };
      const zCaja = f.z;
      const disponible = zCaja - zInterior - R.holguraFondoCorredera;
      const cabe = [...R.largosCorredera].sort((a, b) => b - a).find((l) => l <= disponible + 0.01);
      const largo = k.corredera ?? cabe ?? Math.max(0, Math.floor(disponible));
      if (!cabe && k.corredera === undefined) {
        const menor = Math.min(...R.largosCorredera);
        problemas.push({
          nivel: 'error', codigo: 'corredera', piezaId: q.id, partes: [`${q.id}:frente`],
          mensaje: `No cabe ninguna corredera en “${q.nombre}”: hay ${formatear(disponible, p.unidad)} ${p.unidad} libres de fondo.`,
          ayuda: `Aumenta la profundidad del mueble o agrega en Reglas una corredera más corta que ${formatear(menor, p.unidad)} ${p.unidad}.`,
        });
      }
      correderas[q.id] = largo;
      const t = k.espesor;
      const tf = k.fondoEspesor;
      const bx = hueco.x0 + R.holguraCorredera;
      const bw = hueco.x1 - hueco.x0 - 2 * R.holguraCorredera;
      const by0 = Math.max(f.y + R.reduccionCaja / 2, hueco.y0 + R.holguraVerticalCaja);
      const by1 = Math.min(f.y + f.h - R.reduccionCaja / 2, hueco.y1 - R.holguraVerticalCaja);
      const zb = zCaja - largo;
      const enRanura = R.fondoCajon === 'ranura';
      const yPared = enRanura ? by0 : by0 + tf;
      const hPared = by1 - yPared;
      const deCaja = { grupo: 'cajon' as const, materialId: k.materialId, espesor: t };
      const de_ = q.nombre.toLowerCase();
      agregar(q, 'cajon-lateral', { x: bx, y: yPared, z: zb, w: t, h: hPared, d: largo }, 'x', 'z', { ...deCaja, nombre: `Lateral izq. de ${de_}` }, 'izq');
      agregar(q, 'cajon-lateral', { x: bx + bw - t, y: yPared, z: zb, w: t, h: hPared, d: largo }, 'x', 'z', { ...deCaja, nombre: `Lateral der. de ${de_}` }, 'der');
      agregar(q, 'cajon-contrafrente', { x: bx + t, y: yPared, z: zCaja - t, w: bw - 2 * t, h: hPared, d: t }, 'z', 'x', { ...deCaja, nombre: `Contrafrente de ${de_}` }, 'contra');
      agregar(q, 'cajon-trasera', { x: bx + t, y: yPared, z: zb, w: bw - 2 * t, h: hPared, d: t }, 'z', 'x', { ...deCaja, nombre: `Trasera de ${de_}` }, 'tras');
      const entra = R.profRanura - R.holguraRanura;
      const fondo: Caja = enRanura
        ? { x: bx + t - entra, y: by0 + R.distRanura, z: zb + t - entra, w: bw - 2 * t + 2 * entra, h: tf, d: largo - 2 * t + 2 * entra }
        : { x: bx, y: by0, z: zb, w: bw, h: tf, d: largo };
      agregar(q, 'cajon-fondo', fondo, 'y', 'x', { ...deCaja, materialId: k.fondoMaterialId, espesor: tf, nombre: `Fondo de ${de_}` }, 'fondo');
    }
  }

  // ---------- 6. Uniones ----------
  const contactos = detectarContactos(partes, p);
  return { partes: aplicarEmbutidos(partes, contactos, p), contactos, correderas, problemas };
}
