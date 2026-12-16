/** Compone las hojas del documento: vistas, cortes, piezas, tableros, armado y criterios. */
import type { Resultado } from '../core/calcular';
import type { Eje, Marca, Parte } from '../core/tipos';
import { codigoDe, orientacion, type Corte } from '../core/cortes';
import { GRUPOS_REGLAS, OPCIONES_CONSTRUCCION } from '../core/valores';
import { conUnidad, formatear } from '../core/unidades';
import { tam } from '../core/geometria';
import { esEmbutida } from '../core/uniones';
import { CATEGORIAS, categoriaDe } from '../core/accesorios';

const f1 = (n: number) => String(Number(n.toFixed(1)));
import { COTA, GRIS, ROJO, TINTA, anchoTexto, cotasH, cotasV, linea, parrafo, partirLineas, recortar, rect, tabla, texto, type Hoja, type Prim } from './dibujo';
import { dibujarIso, dibujarOrtogonal } from './vistas';

const PAPELES = { carta: [279.4, 215.9], a4: [297, 210] } as const;
const ESCALAS = [1, 2, 2.5, 5, 7.5, 10, 12.5, 15, 20, 25, 30, 40, 50, 75, 100, 150, 200];
const escalaPara = (f: number) => ESCALAS.find((e) => e >= f) ?? Math.ceil(f);
const M = 10;
const PIE = 18;
const unicos = (v: number[], tol = 0.15) => [...v].sort((a, b) => a - b).filter((n, i, a) => i === 0 || n - a[i - 1] > tol);

export const SECCIONES = ['Ficha técnica', 'Vistas', 'Despiezado', 'Cortes y herrajes', 'Piezas a detalle', 'Tableros', 'Armado', 'Criterios'] as const;

/** Coloca el logo dentro de una caja sin deformarlo. */
function logoEn(m: Marca | undefined, x: number, y: number, w: number, h: number, alin: 'start' | 'end' = 'start'): { prim: Prim; w: number } | null {
  if (!m?.logo || !(m.logo.w > 0 && m.logo.h > 0)) return null;
  const k = Math.min(w / m.logo.w, h / m.logo.h);
  const lw = m.logo.w * k;
  const lh = m.logo.h * k;
  return { prim: { t: 'imagen', x: alin === 'end' ? x + w - lw : x, y: y + (h - lh) / 2, w: lw, h: lh, src: m.logo.src }, w: lw };
}

const colorValido = (c?: string) => (c && /^#[0-9a-f]{6}$/i.test(c) ? c : TINTA);

/** Junta los datos de contacto en renglones cortos. */
export function contacto(m?: Marca): string[] {
  if (!m) return [];
  return [[m.responsable, m.telefono].filter(Boolean).join('  ·  '), [m.correo, m.sitio].filter(Boolean).join('  ·  '), m.direccion].map((x) => x.trim()).filter(Boolean);
}

export function generarHojas(r: Resultado, marca?: Marca): Hoja[] {
  const p = r.proyecto;
  const { partes } = r.modelo;
  if (!partes.length) return [];
  const [W, H] = PAPELES[p.papel];
  const x0 = M + 4;
  const x1 = W - M - 4;
  const y0 = M + 4;
  const y1 = H - M - PIE - 3;
  const f = (n: number) => formatear(n, p.unidad);
  const u = (n: number) => conUnidad(n, p.unidad);
  const hojas: (Hoja & { escala: string })[] = [];
  const nueva = (seccion: (typeof SECCIONES)[number], titulo: string, escala = '') => {
    const h = { seccion, titulo, w: W, h: H, prims: [] as Prim[], escala };
    hojas.push(h);
    return h;
  };
  const nombreMat = (id: string) => p.materiales.find((m) => m.id === id)?.nombre ?? 'Sin material';
  const acento = colorValido(marca?.color);
  const fecha = new Date(p.modificado).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' });
  const ficha = p.ficha;

  // ---------- Ficha técnica ----------
  {
    const h = nueva('Ficha técnica', 'Ficha técnica');
    const o = h.prims;
    // Encabezado: logo y datos del negocio a la izquierda; tipo de documento a la derecha.
    const logo = logoEn(marca, x0, y0, 48, 22);
    if (logo) o.push(logo.prim);
    const tx = logo ? x0 + logo.w + 6 : x0;
    const negocio = marca?.negocio.trim();
    let ty = y0 + 6;
    if (negocio) { o.push(texto(tx, ty, recortar(negocio, x1 - tx - 60, 5.4, true), 5.4, { negrita: true })); ty += 5; }
    for (const l of contacto(marca)) { o.push(texto(tx, ty, recortar(l, x1 - tx - 60, 2.7), 2.7, { color: GRIS })); ty += 3.8; }
    o.push(texto(x1, y0 + 6, 'FICHA TÉCNICA', 3.4, { ancla: 'end', negrita: true, color: acento }));
    o.push(texto(x1, y0 + 11, fecha, 2.7, { ancla: 'end', color: GRIS }));
    if (ficha?.folio.trim()) o.push(texto(x1, y0 + 15, recortar(`Folio ${ficha.folio.trim()}`, 55, 2.7), 2.7, { ancla: 'end', color: GRIS }));
    const yr = Math.max(logo ? y0 + 25 : y0 + 14, ty + 1, ficha?.folio.trim() ? y0 + 18 : 0);
    o.push(rect(x0, yr, x1 - x0, 1, { relleno: acento, trazo: undefined }));

    // Nombre del mueble
    let y = parrafo(o, x0, yr + 4, p.nombre, x1 - x0, 7.5, { negrita: true });
    o.push(texto(x0, y + 3.6, `${f(p.medidas.ancho)} × ${f(p.medidas.alto)} × ${f(p.medidas.profundidad)} ${p.unidad}  (ancho × alto × fondo)`, 3.4, { color: GRIS }));
    y += 9;

    // Dibujo a la izquierda, datos a la derecha
    const colX = x0 + (x1 - x0) * 0.5 + 6;
    o.push(...dibujarIso(partes, p, x0, y + 2, colX - x0 - 12, y1 - y - 4));
    const colW = x1 - colX;
    let yd = y;
    const seccion = (t: string) => {
      o.push(texto(colX, yd + 3.6, t.toUpperCase(), 2.6, { negrita: true, color: acento }));
      yd += 5;
      o.push(linea(colX, yd, x1, yd, { trazo: acento, grosor: 0.3 }));
      yd += 0.6;
    };
    const dato = (k: string, v: string, max = 3) => {
      if (yd > y1 - 6) return;
      const todas = partirLineas(v || '—', colW - 40, 2.8);
      const lineas = todas.slice(0, max);
      if (todas.length > max) lineas[max - 1] = recortar(`${lineas[max - 1]} ${todas[max]}`, colW - 40, 2.8);
      lineas.forEach((l, i) => o.push(texto(colX + 38, yd + 3.9 + i * 3.6, l, 2.8)));
      o.push(texto(colX, yd + 3.9, k, 2.5, { color: GRIS }));
      yd += 2 + lineas.length * 3.6;
      o.push(linea(colX, yd, x1, yd, { trazo: '#dfe4e3', grosor: 0.12 }));
    };
    if (ficha && (ficha.cliente.trim() || ficha.acabado.trim())) {
      seccion('Encargo');
      if (ficha.cliente.trim()) dato('Cliente', ficha.cliente.trim());
      if (ficha.acabado.trim()) dato('Acabado', ficha.acabado.trim());
      yd += 4;
    }
    seccion('Especificaciones');
    dato('Medidas totales', `${f(p.medidas.ancho)} × ${f(p.medidas.alto)} × ${f(p.medidas.profundidad)} ${p.unidad}`);
    const usados = new Map<string, Set<number>>();
    for (const a of partes) { if (!usados.has(a.materialId)) usados.set(a.materialId, new Set()); usados.get(a.materialId)!.add(a.espesor); }
    dato('Materiales', [...usados].map(([id, es]) => `${nombreMat(id)} (${[...es].sort((a, b) => a - b).map(u).join(', ')})`).join('; '));
    dato('Unión principal', p.uniones.find((x) => x.id === p.unionId)?.nombre ?? '');
    dato('Piezas a cortar', `${r.cortes.reduce((n, c) => n + c.cantidad, 0)} piezas en ${r.cortes.length} medidas distintas`);
    if (r.despiece.length) dato('Tableros', r.despiece.map((g) => `${g.hojas.length} ${g.hojas.length === 1 ? 'hoja' : 'hojas'} de ${nombreMat(g.materialId)} ${u(g.espesor)}`).join('; '));
    const herr = r.herrajes.filter((x) => !/cubrecanto/i.test(x.nombre));
    if (herr.length) dato('Herrajes', herr.map((x) => `${x.nombre}: ${x.cantidad} ${x.unidad}`).join('; '), 6);
    const notas = ficha?.notas.trim();
    if (notas && yd < y1 - 14) {
      yd += 4;
      seccion('Notas');
      parrafo(o, colX, yd + 0.6, notas, colW, 2.8);
    }
  }

  // ---------- Vistas ----------
  {
    const { ancho, alto, profundidad } = p.medidas;
    const izq = 16; const der = 24; const entre = 14; const abajo = 22; const arriba = 7;
    const libreW = x1 - x0 - izq - der - entre - 12;
    const libreH = y1 - y0 - abajo - arriba * 2 - 8;
    const e = escalaPara(Math.max((ancho + profundidad) / libreW, (alto + profundidad) / libreH));
    const s = 1 / e;
    const h = nueva('Vistas', 'Vistas generales', `1:${formatear(e, 'mm')}`);
    const o = h.prims;
    const fx = x0 + izq;
    const fy = y1 - abajo - alto * s;
    const ly = fx + ancho * s + der + entre;
    const py = fy - 13 - profundidad * s;
    const titulo = (x: number, y: number, t: string) => o.push(texto(x, y - 2.2, t, 3, { negrita: true }));

    titulo(fx, py, 'Arriba');
    o.push(...dibujarOrtogonal(partes, p, 'arriba', fx, py, s));
    cotasV(o, [0, profundidad], py, s, fx - 7, fx, f, 2.5, true);

    titulo(fx, fy, 'Frente');
    o.push(...dibujarOrtogonal(partes, p, 'frente', fx, fy, s));
    cotasV(o, [0, alto], fy, s, fx - 7, fx, f, 2.8, true);
    const enPapel = (y: number) => alto - y;
    const horizontales = partes.filter((a) => a.grupo === 'estructura' && a.ejeEspesor === 'y');
    cotasV(o, unicos([0, alto, ...horizontales.flatMap((a) => [enPapel(a.caja.y), enPapel(a.caja.y + a.caja.h)])]), fy, s, fx + ancho * s + 5, fx + ancho * s, f);
    const frentes = partes.filter((a) => a.rol === 'cajon-frente' || a.rol === 'puerta');
    const vistos = new Set<string>();
    for (const a of frentes) {
      const k = `${a.caja.y}|${a.caja.h}`;
      if (vistos.has(k)) continue;
      vistos.add(k);
      cotasV(o, [enPapel(a.caja.y + a.caja.h), enPapel(a.caja.y)], fy, s, fx + ancho * s + 15, fx + ancho * s + 11, f);
    }
    const verticales = partes.filter((a) => a.grupo === 'estructura' && (a.rol === 'pata' || a.ejeEspesor === 'x') && a.rol !== 'faldon');
    cotasH(o, unicos([0, ancho, ...verticales.flatMap((a) => [a.caja.x, a.caja.x + a.caja.w])]), fx, s, fy + alto * s + 5, fy + alto * s, f);
    cotasH(o, [0, ancho], fx, s, fy + alto * s + 16, fy + alto * s + 11, f, 2.8);

    titulo(ly, fy, 'Lado derecho');
    o.push(...dibujarOrtogonal(partes, p, 'lado', ly, fy, s));
    const prof = (a: Parte) => [profundidad - a.caja.z - a.caja.d, profundidad - a.caja.z];
    const deFondo = partes.filter((a) => a.rol === 'costado' || a.rol === 'respaldo' || a.rol === 'pata' || a.rol === 'cajon-frente' || a.rol === 'puerta');
    cotasH(o, unicos([0, profundidad, ...deFondo.flatMap(prof)]), ly, s, fy + alto * s + 5, fy + alto * s, f);
    cotasH(o, [0, profundidad], ly, s, fy + alto * s + 16, fy + alto * s + 11, f, 2.8);

    // La vista 3D va donde quepa más grande: arriba a la derecha o a un lado.
    const isoW = (ancho + profundidad) * 0.866;
    const isoH = alto + (ancho + profundidad) / 2;
    const bx = ly + profundidad * s + 12;
    const zonas = [
      { x: ly - 8, y: y0 + 5, w: x1 - ly + 8, h: fy - 15 - y0 },
      { x: bx, y: y0 + 5, w: x1 - bx, h: y1 - y0 - 5 },
    ];
    const cabe = (z: (typeof zonas)[number]) => Math.min(z.w / isoW, z.h / isoH);
    const z = cabe(zonas[0]) >= cabe(zonas[1]) ? zonas[0] : zonas[1];
    if (cabe(z) > 0) {
      titulo(z.x + 8, y0 + 5, 'Vista 3D');
      o.push(...dibujarIso(partes, p, z.x, z.y, z.w, z.h));
    }
  }
  // ---------- Despiezado ----------
  {
    const h = nueva('Despiezado', 'Mueble despiezado');
    const anchoTabla = 92;
    h.prims.push(...dibujarIso(partes, p, x0, y0, x1 - x0 - anchoTabla - 5, y1 - y0, { explosion: 1, globos: (a) => codigoDe(r.cortes, a.id) }));
    tabla(h.prims, x1 - anchoTabla, y0, [{ titulo: 'Pieza', ancho: 12, alin: 'middle' }, { titulo: 'Nombre', ancho: 66 }, { titulo: 'Cant.', ancho: 14, alin: 'end' }],
      r.cortes.map((c) => [c.codigo, c.nombre, String(c.cantidad)]), y1);
  }

  // ---------- Cortes y herrajes ----------
  {
    const cols = [
      { titulo: 'Pieza', ancho: 13, alin: 'middle' as const }, { titulo: 'Nombre', ancho: 74 }, { titulo: 'Cant.', ancho: 13, alin: 'end' as const },
      { titulo: `Largo (${p.unidad})`, ancho: 24, alin: 'end' as const }, { titulo: `Ancho (${p.unidad})`, ancho: 24, alin: 'end' as const }, { titulo: `Espesor (${p.unidad})`, ancho: 25, alin: 'end' as const },
      { titulo: 'Material', ancho: 42 }, { titulo: 'Cubrecanto', ancho: x1 - x0 - 215 },
    ];
    let filas = r.cortes.map((c) => [c.codigo, c.nombre, String(c.cantidad), f(c.largo), f(c.ancho), f(c.espesor), nombreMat(c.materialId), describirCanto(c)]);
    do {
      const h = nueva('Cortes y herrajes', 'Lista de cortes');
      const t = tabla(h.prims, x0, y0, cols, filas, y1 - 10);
      filas = t.resto;
      if (!filas.length) parrafo(h.prims, x0, t.y + 2, `El largo corre a lo largo de la veta. ${p.reglas.descontarCanto ? 'Las medidas ya descuentan el cubrecanto.' : 'Las medidas no descuentan el cubrecanto.'} La app no suma sobrantes para cepillar o refilar.`, x1 - x0, 2.6, { color: GRIS });
    } while (filas.length);
    let hs = r.herrajes.map((x) => [CATEGORIAS.find((k) => k.id === categoriaDe(x.nombre))?.nombre ?? '', x.nombre, `${f1(x.cantidad)} ${x.unidad}`, x.uso]);
    while (hs.length) {
      const h = nueva('Cortes y herrajes', 'Herrajes y accesorios');
      const t = tabla(h.prims, x0, y0, [{ titulo: 'Tipo', ancho: 38 }, { titulo: 'Herraje', ancho: 96 }, { titulo: 'Cantidad', ancho: 26, alin: 'end' }, { titulo: 'Para', ancho: x1 - x0 - 160 }], hs, y1 - 10);
      hs = t.resto;
      if (!hs.length) parrafo(h.prims, x0, t.y + 2, 'Cantidades exactas según el diseño, salvo el cubrecanto. Compra algunas piezas extra y confirma medidas con tu proveedor.', x1 - x0, 2.6, { color: GRIS });
    }
  }

  // ---------- Piezas a detalle ----------
  {
    const fichas = fichasDePiezas(r);
    const cw = (x1 - x0) / 3;
    const ch = (y1 - y0) / 2;
    fichas.forEach((ficha, i) => {
      if (i % 6 === 0) nueva('Piezas a detalle', 'Piezas a detalle');
      const col = i % 3;
      const fila = Math.floor((i % 6) / 3);
      dibujarFicha(hojas.at(-1)!.prims, r, ficha, x0 + col * cw, y0 + fila * ch, cw, ch);
    });
  }

  // ---------- Tableros ----------
  for (const g of r.despiece) {
    g.hojas.forEach((hc, i) => {
      const e = escalaPara(Math.max(g.largo / (x1 - x0 - 12), g.ancho / (y1 - y0 - 24)));
      const s = 1 / e;
      const h = nueva('Tableros', `${nombreMat(g.materialId)} de ${u(g.espesor)}, hoja ${i + 1} de ${g.hojas.length}`, `1:${formatear(e, 'mm')}`);
      const o = h.prims;
      const ox = x0 + 10;
      const oy = y0 + 9;
      o.push(rect(ox, oy, g.largo * s, g.ancho * s, { relleno: '#f1f3f2', grosor: 0.35 }));
      for (const q of hc.sobrantes) {
        o.push(rect(ox + q.x * s, oy + q.y * s, q.w * s, q.h * s, { guion: true, grosor: 0.13, trazo: '#8a9599' }));
        if (q.w * s > 26 && q.h * s > 6) o.push(texto(ox + (q.x + q.w / 2) * s, oy + (q.y + q.h / 2) * s, `Sobrante ${f(q.w)} × ${f(q.h)}`, 2.4, { ancla: 'middle', color: GRIS }));
      }
      for (const q of hc.colocadas) {
        const [px, py, pw, ph] = [ox + q.x * s, oy + q.y * s, q.largo * s, q.ancho * s];
        o.push(rect(px, py, pw, ph, { relleno: '#eadcc0', grosor: 0.25 }));
        if (ph > 11 && pw > 11) {
          o.push(texto(px + pw / 2, py + ph / 2 + 1.4, q.codigo, 4.2, { ancla: 'middle', negrita: true }));
          const sl = f(q.largo); const sa = f(q.ancho);
          if (anchoTexto(sl, 2.2) < pw - 2) o.push(texto(px + pw / 2, py + 2.8, sl, 2.2, { ancla: 'middle', color: COTA }));
          if (anchoTexto(sa, 2.2) < ph - 2) o.push(texto(px + 2.8, py + ph / 2, sa, 2.2, { ancla: 'middle', rot: -90, color: COTA }));
        } else {
          const s1 = `${q.codigo}  ${f(q.largo)} × ${f(q.ancho)}`;
          const t = Math.min(2.3, Math.max(1.6, Math.min(pw, ph) * 0.7));
          if (pw >= ph) o.push(texto(px + pw / 2, py + ph / 2 + t * 0.35, anchoTexto(s1, t) < pw - 1 ? s1 : q.codigo, t, { ancla: 'middle' }));
          else o.push(texto(px + pw / 2 + t * 0.35, py + ph / 2, anchoTexto(s1, t) < ph - 1 ? s1 : q.codigo, t, { ancla: 'middle', rot: -90 }));
        }
      }
      cotasH(o, [0, g.largo], ox, s, oy - 4, oy, f, 2.5);
      cotasV(o, [0, g.ancho], oy, s, ox - 4, ox, f, 2.5, true);
      const veta = p.materiales.find((m) => m.id === g.materialId)?.veta;
      parrafo(o, ox, oy + g.ancho * s + 3, `Aprovechamiento del material: ${Math.round(g.aprovechamiento * 100)} % en ${g.hojas.length} ${g.hojas.length === 1 ? 'hoja' : 'hojas'}. Margen de corte: ${u(p.reglas.kerf)}. Refilado por lado: ${u(p.reglas.refilado)}. ${veta ? 'La veta corre a lo largo de la hoja; las piezas no se giran.' : 'Material sin veta; las piezas se pueden girar.'}`, x1 - ox, 2.6);
    });
  }

  // ---------- Armado ----------
  {
    const cw = (x1 - x0 - 8) / 2;
    r.pasos.forEach((paso, i) => {
      if (i % 2 === 0) nueva('Armado', 'Instructivo de armado');
      const o = hojas.at(-1)!.prims;
      const x = x0 + (i % 2) * (cw + 8);
      if (i % 2) o.push(linea(x - 4, y0, x - 4, y1, { trazo: '#c3cccb', grosor: 0.15 }));
      o.push({ t: 'circulo', x: x + 4.5, y: y0 + 4.5, r: 4.5, relleno: TINTA, trazo: TINTA, grosor: 0 });
      o.push(texto(x + 4.5, y0 + 6.1, String(i + 1), 4.6, { ancla: 'middle', negrita: true, color: '#ffffff' }));
      let y = parrafo(o, x + 12, y0 + 1, paso.titulo, cw - 12, 4.4, { negrita: true });
      y = Math.max(y, y0 + 10);
      const visibles = partes.filter((a) => paso.nuevas.includes(a.id) || paso.puestas.includes(a.id));
      // El texto manda: primero se mide y el dibujo usa lo que sobra.
      const bloque: Prim[] = [];
      let yt = 0;
      for (const t of paso.texto) {
        bloque.push({ t: 'circulo', x: x + 1, y: yt + 2, r: 0.55, relleno: TINTA, trazo: TINTA, grosor: 0 });
        yt = parrafo(bloque, x + 4, yt, t, cw - 4, 3) + 1;
      }
      if (paso.herrajes.length) yt = parrafo(bloque, x, yt + 1, `Necesitas: ${paso.herrajes.map((k) => `${k.cantidad} × ${k.nombre.charAt(0).toLowerCase()}${k.nombre.slice(1)}`).join('; ')}.`, cw, 2.8, { color: COTA }) + 1;
      if (paso.consejo) yt = parrafo(bloque, x, yt + 1, `Consejo: ${paso.consejo}`, cw, 2.8, { color: GRIS });
      const altoDibujo = Math.min(95, y1 - y - yt - 6);
      if (altoDibujo > 18) {
        if (visibles.length) {
          const nuevas = new Set(paso.nuevas);
          const esCaja = paso.titulo.startsWith('Arma la caja') || /^Arma las \d+ cajas/.test(paso.titulo);
          // Las cajas de cajón se arman fuera del mueble: se dibujan solas.
          const aDibujar = esCaja ? visibles.filter((a) => nuevas.has(a.id) && a.piezaId === visibles.find((b) => nuevas.has(b.id))!.piezaId) : visibles;
          o.push(...dibujarIso(aDibujar, p, x + 4, y + 2, cw - 8, altoDibujo, { color: (a) => (nuevas.has(a.id) ? '#a9c8f0' : '#eceeec'), globos: (a) => (nuevas.has(a.id) ? codigoDe(r.cortes, a.id) : undefined) }));
        } else if (i === r.pasos.length - 1) o.push(...dibujarIso(partes, p, x + 4, y + 2, cw - 8, altoDibujo));
        else if (i === 0) o.push(...dibujarIso(partes, p, x + 4, y + 2, cw - 8, altoDibujo, { explosion: 1, globos: (a) => codigoDe(r.cortes, a.id) }));
        else if (paso.titulo.startsWith('Atornilla las correderas')) o.push(...dibujarIso(partes.filter((a) => ['costado', 'division'].includes(a.rol) || a.rol === 'cajon-lateral'), p, x + 4, y + 2, cw - 8, altoDibujo, { color: (a) => (a.grupo === 'cajon' ? '#a9c8f0' : '#eceeec') }));
        else o.push(...dibujarIso(partes.filter((a) => a.grupo === 'estructura'), p, x + 4, y + 2, cw - 8, altoDibujo, { explosion: 0.6 }));
        y += altoDibujo + 5;
      }
      o.push(...bloque.map((b): Prim => (b.t === 'texto' || b.t === 'circulo' ? { ...b, y: b.y + y } : b)));
    });
  }

  // ---------- Criterios ----------
  {
    const filas: string[][] = OPCIONES_CONSTRUCCION.map((c) => [c.nombre, c.opciones.find((x) => x[0] === p.reglas[c.clave])?.[1] ?? '']);
    filas.push(['Unión principal', p.uniones.find((x) => x.id === p.unionId)?.nombre ?? ''], ['Unión de cajas de cajón', p.uniones.find((x) => x.id === p.unionCajonId)?.nombre ?? '']);
    for (const g of GRUPOS_REGLAS) for (const c of g.campos) filas.push([c.nombre, c.esMedida === false ? String(p.reglas[c.clave]) : u(p.reglas[c.clave])]);
    filas.push(['Correderas disponibles', p.reglas.largosCorredera.map(f).join(', ')]);
    const h = nueva('Criterios', 'Medidas y holguras usadas');
    const y = parrafo(h.prims, x0, y0, 'Estos son los valores con los que se calculó el mueble. No son normas universales: ajústalos en Reglas según tus herrajes, tu disco y tu forma de trabajar.', x1 - x0, 3) + 3;
    const cw = (x1 - x0 - 8) / 2;
    const cols = [{ titulo: 'Criterio', ancho: cw - 48 }, { titulo: 'Valor', ancho: 48, alin: 'end' as const }];
    const mitad = Math.ceil(filas.length / 2);
    tabla(h.prims, x0, y, cols, filas.slice(0, mitad), y1, 2.6);
    tabla(h.prims, x0 + cw + 8, y, cols, filas.slice(mitad), y1, 2.6);
  }

  // Marco y cajetín
  const errores = r.avisos.filter((a) => a.nivel === 'error').length;
  const negocio = marca?.negocio.trim() ?? '';
  const datos = contacto(marca);
  const pie = marca?.pie.trim() ?? '';
  hojas.forEach((h, i) => {
    const yp = H - M - PIE;
    const o = h.prims;
    const etiqueta = (x: number, y: number, t: string) => o.push(texto(x, y, t, 1.9, { color: GRIS, negrita: true }));
    o.push(rect(M, M, W - 2 * M, H - 2 * M, { grosor: 0.4 }), linea(M, yp, W - M, yp, { trazo: acento, grosor: 0.8 }));
    // Quién lo hizo
    const cA = M + 70;
    const logo = logoEn(marca, M + 2.5, yp + 2.5, 20, PIE - 5);
    if (logo) o.push(logo.prim);
    const ta = logo ? M + 2.5 + logo.w + 3 : M + 3;
    const anchoA = cA - ta - 2;
    etiqueta(ta, yp + 3.8, 'ELABORÓ');
    if (negocio) {
      o.push(texto(ta, yp + 8.2, recortar(negocio, anchoA, 3.2, true), 3.2, { negrita: true }));
      datos.slice(0, 2).forEach((l, k) => o.push(texto(ta, yp + 11.9 + k * 3, recortar(l, anchoA, 2.2), 2.2, { color: GRIS })));
    } else o.push(linea(ta, yp + 13, cA - 4, yp + 13, { trazo: '#b9c3c2', grosor: 0.15 }));
    // Qué mueble
    const cB = cA + 66;
    o.push(linea(cA, yp, cA, H - M, { grosor: 0.2 }));
    etiqueta(cA + 3, yp + 3.8, 'PROYECTO');
    o.push(texto(cA + 3, yp + 8.2, recortar(p.nombre, 60, 3.2, true), 3.2, { negrita: true }));
    o.push(texto(cA + 3, yp + 11.9, `${f(p.medidas.ancho)} × ${f(p.medidas.alto)} × ${f(p.medidas.profundidad)} ${p.unidad}`, 2.3, { color: GRIS }));
    if (ficha?.cliente.trim()) o.push(texto(cA + 3, yp + 15, recortar(`Cliente: ${ficha.cliente.trim()}`, 60, 2.3), 2.3, { color: GRIS }));
    // Qué muestra la hoja
    const cD = W - M - 66;
    o.push(linea(cB, yp, cB, H - M, { grosor: 0.2 }));
    etiqueta(cB + 3, yp + 3.8, 'CONTENIDO');
    const lineas = partirLineas(h.titulo, cD - cB - 6, 3);
    const dos = errores ? lineas.slice(0, 1) : lineas.slice(0, 2);
    dos.forEach((l, k) => o.push(texto(cB + 3, yp + 8.2 + k * 3.8, k === dos.length - 1 && lineas.length > dos.length ? recortar(`${l} ${lineas.slice(k + 1).join(' ')}`, cD - cB - 6, 3) : l, 3)));
    if (errores) o.push(texto(cB + 3, yp + 13, recortar(`Diseño con ${errores} ${errores === 1 ? 'error' : 'errores'}: no cortar todavía`, cD - cB - 6, 2.3), 2.3, { color: ROJO, negrita: true }));
    // Escala y unidades
    const cE = W - M - 33;
    o.push(linea(cD, yp, cD, H - M, { grosor: 0.2 }), linea(cE, yp, cE, H - M, { grosor: 0.2 }), linea(cD, yp + PIE / 2, W - M, yp + PIE / 2, { trazo: '#c3cccb', grosor: 0.15 }));
    etiqueta(cD + 3, yp + 3.4, 'ESCALA');
    o.push(texto(cD + 3, yp + 7.6, h.escala || 'Sin escala', 2.8));
    etiqueta(cD + 3, yp + PIE / 2 + 3.4, 'UNIDADES');
    o.push(texto(cD + 3, yp + PIE / 2 + 7.6, p.unidad === 'in' ? 'Pulgadas' : p.unidad === 'cm' ? 'Centímetros' : 'Milímetros', 2.8));
    // Número de hoja y fecha
    etiqueta(cE + 3, yp + 3.4, 'HOJA');
    o.push(texto(cE + 3, yp + 7.6, `${i + 1} de ${hojas.length}`, 2.8, { negrita: true }));
    etiqueta(cE + 3, yp + PIE / 2 + 3.4, ficha?.folio.trim() ? 'FOLIO / FECHA' : 'FECHA');
    o.push(texto(cE + 3, yp + PIE / 2 + 7.6, recortar(ficha?.folio.trim() ? `${ficha.folio.trim()} · ${fecha}` : fecha, 28, 2.6), 2.6));
    if (pie) o.push(texto(W / 2, H - M + 4.2, recortar(pie, W - 2 * M, 2), 2, { ancla: 'middle', color: GRIS }));
  });
  return hojas;
}

export function describirCanto(c: Corte): string {
  const n = [c.cantoLargo ? `${c.cantoLargo} ${c.cantoLargo > 1 ? 'largos' : 'largo'}` : '', c.cantoAncho ? `${c.cantoAncho} ${c.cantoAncho > 1 ? 'anchos' : 'ancho'}` : ''].filter(Boolean);
  return n.join(' y ') || 'Sin cubrecanto';
}

// ---------- Fichas de pieza ----------
interface Barreno { l: number; a: number; cara: string; canto: boolean }
interface Ficha { corte: Corte; parte: Parte; cantidad: number; marcas: Barreno[]; ranuras: { l: number; a: number; w: number; h: number }[]; espejo: boolean; largo: Eje; ancho: Eje }

const CARAS: Record<string, string> = { 'x-': 'cara izquierda', 'x+': 'cara derecha', 'y-': 'cara de abajo', 'y+': 'cara de arriba', 'z-': 'cara de atrás', 'z+': 'cara del frente' };

export function fichasDePiezas(r: Resultado): Ficha[] {
  const p = r.proyecto;
  const fichas: Ficha[] = [];
  for (const corte of r.cortes) {
    const variantes = new Map<string, Ficha>();
    for (const id of corte.partes) {
      const parte = r.modelo.partes.find((a) => a.id === id)!;
      const e = orientacion(parte, corte.veta);
      const marcas: Barreno[] = [];
      const ranuras: Ficha['ranuras'] = [];
      for (const c of r.modelo.contactos) {
        if (c.a !== id && c.b !== id) continue;
        if (esEmbutida(p, c.unionId)) {
          if (c.b !== id || c.eje !== parte.ejeEspesor) continue;
          const otra = r.modelo.partes.find((a) => a.id === c.a)!.caja;
          const corte1 = (eje: Eje) => { const ini = Math.max(otra[eje], parte.caja[eje]); const fin = Math.min(otra[eje] + tam(otra, eje), parte.caja[eje] + tam(parte.caja, eje)); return [ini - parte.caja[eje], fin - ini]; };
          const [l, w] = corte1(e.largo);
          const [a, h] = corte1(e.ancho);
          ranuras.push({ l, a, w, h });
          continue;
        }
        const canto = c.eje !== parte.ejeEspesor;
        for (const q of c.puntos) {
          const medio = parte.caja[c.eje] + tam(parte.caja, c.eje) / 2;
          marcas.push({ l: q[e.largo] - parte.caja[e.largo], a: q[e.ancho] - parte.caja[e.ancho], canto, cara: canto ? 'canto' : CARAS[`${c.eje}${q[c.eje] > medio ? '+' : '-'}`] });
        }
      }
      const firma = (conCara: boolean) => [...marcas.map((m) => `${m.l.toFixed(1)},${m.a.toFixed(1)}${conCara ? m.cara : m.canto}`), ...ranuras.map((q) => JSON.stringify(q))].sort().join(';');
      const previa = variantes.get(firma(false));
      if (previa) {
        previa.cantidad++;
        if (firma(true) !== [...previa.marcas.map((m) => `${m.l.toFixed(1)},${m.a.toFixed(1)}${m.cara}`), ...previa.ranuras.map((q) => JSON.stringify(q))].sort().join(';')) previa.espejo = true;
      } else variantes.set(firma(false), { corte, parte, cantidad: 1, marcas, ranuras, espejo: false, largo: e.largo, ancho: e.ancho });
    }
    fichas.push(...variantes.values());
  }
  return fichas;
}

function dibujarFicha(o: Prim[], r: Resultado, fi: Ficha, x: number, y: number, w: number, h: number) {
  const p = r.proyecto;
  const f = (n: number) => formatear(n, p.unidad);
  const L = tam(fi.parte.caja, fi.largo);
  const A = tam(fi.parte.caja, fi.ancho);
  if (!(L > 0 && A > 0)) return;
  o.push(rect(x + 1, y + 1, w - 2, h - 2, { trazo: '#c3cccb', grosor: 0.15 }));
  const titulo = fi.cantidad === 1 && fi.corte.cantidad > 1 ? fi.parte.nombre : fi.corte.nombre;
  o.push(texto(x + 4, y + 6.5, fi.corte.codigo, 4.6, { negrita: true }), texto(x + 12, y + 6.3, recortar(titulo, w - 36, 3, true), 3, { negrita: true }), texto(x + w - 4, y + 6.3, `${fi.cantidad} ${fi.cantidad === 1 ? 'pza' : 'pzas'}`, 2.8, { ancla: 'end' }));
  const mat = p.materiales.find((m) => m.id === fi.parte.materialId)?.nombre ?? '';
  o.push(texto(x + 4, y + 10.5, recortar(`${mat}, espesor ${conUnidad(fi.parte.espesor, p.unidad)}`, w - 8, 2.4), 2.4, { color: GRIS }));
  const dw = w - 34;
  const dh = h - 44;
  const s = Math.min(dw / L, dh / A);
  const px = x + 12 + (dw - L * s) / 2;
  const py = y + 18 + (dh - A * s) / 2;
  const Y = (a: number) => py + (A - a) * s; // `a` crece hacia arriba
  o.push(rect(px, py, L * s, A * s, { relleno: '#f5f1e7', grosor: 0.3 }));
  // Orillas con cubrecanto
  if (p.materiales.find((m) => m.id === fi.parte.materialId)?.tipo !== 'macizo') {
    for (const c of fi.parte.cantos) {
      const e = { trazo: ROJO, grosor: 0.6 };
      const mas = c[1] === '+';
      if (c[0] === fi.largo) { const X = mas ? px + L * s : px; o.push(linea(X, py, X, py + A * s, e)); }
      else if (c[0] === fi.ancho) { const v = mas ? py : py + A * s; o.push(linea(px, v, px + L * s, v, e)); }
    }
  }
  for (const q of fi.ranuras) o.push(rect(px + q.l * s, Y(q.a + q.h), q.w * s, q.h * s, { guion: true, grosor: 0.2, relleno: '#dfe6ea' }));
  const primera = fi.marcas.find((m) => !m.canto)?.cara;
  for (const m of fi.marcas) {
    const X = px + m.l * s;
    const v = Y(m.a);
    if (m.canto) {
      const horizontal = m.a < 0.1 || m.a > A - 0.1;
      o.push(horizontal ? linea(X, v - 1.3, X, v + 1.3, { grosor: 0.4 }) : linea(X - 1.3, v, X + 1.3, v, { grosor: 0.4 }));
    } else o.push({ t: 'circulo', x: X, y: v, r: 0.8, trazo: TINTA, grosor: 0.2, relleno: m.cara === primera ? TINTA : '#ffffff' });
  }
  const ls = unicos([0, L, ...fi.marcas.map((m) => m.l), ...fi.ranuras.flatMap((q) => [q.l, q.l + q.w])], 0.6);
  const as = unicos([0, A, ...fi.marcas.map((m) => A - m.a), ...fi.ranuras.flatMap((q) => [A - q.a, A - q.a - q.h])], 0.6);
  const abajo = py + A * s;
  if (ls.length > 2 && ls.length <= 12) cotasH(o, ls, px, s, abajo + 4, abajo, f, 1.9);
  if (as.length > 2 && as.length <= 12) cotasV(o, as, py, s, px + L * s + 3.5, px + L * s, f, 1.9);
  cotasH(o, [0, L], px, s, py - 3.5, py, f, 2.5);
  cotasV(o, [0, A], py, s, px - 4, px, f, 2.5, true);
  // Referencia de posición en el mueble
  const orilla = (e: Eje) => ({ x: 'derecha', y: 'arriba', z: 'frente' })[e];
  const caras = [...new Set(fi.marcas.filter((m) => !m.canto).map((m) => m.cara))];
  const notas = [
    `En el dibujo: ${orilla(fi.largo)} a la derecha, ${orilla(fi.ancho)} hacia arriba.`,
    fi.espejo ? 'Barrena estas piezas en espejo.' : '',
    caras.length ? `Punto negro: ${caras[0]}${caras[1] ? `. Punto blanco: ${caras[1]}` : ''}. Raya: canto.` : fi.marcas.length ? 'Raya: centro en el canto.' : fi.ranuras.length ? `Ranura de ${conUnidad(p.reglas.profEmbutido, p.unidad)} de profundidad.` : '',
  ].filter(Boolean).join(' ');
  parrafo(o, x + 4, y + h - 12.5, notas, w - 8, 2.2, { color: GRIS });
}
