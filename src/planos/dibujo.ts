/**
 * Primitivas de dibujo en milímetros de papel. La pantalla (SVG) y el PDF
 * pintan exactamente la misma lista, así que siempre coinciden.
 */
export interface Trazo { trazo?: string; grosor?: number; relleno?: string; guion?: boolean }
export type Prim =
  | ({ t: 'linea'; x1: number; y1: number; x2: number; y2: number } & Trazo)
  | ({ t: 'poli'; pts: [number, number][] } & Trazo)
  | ({ t: 'circulo'; x: number; y: number; r: number } & Trazo)
  | { t: 'imagen'; x: number; y: number; w: number; h: number; src: string }
  | { t: 'texto'; x: number; y: number; s: string; tam: number; ancla?: 'start' | 'middle' | 'end'; rot?: number; negrita?: boolean; color?: string };

export interface Hoja { seccion: string; titulo: string; w: number; h: number; prims: Prim[] }

export const TINTA = '#1b2a30';
export const GRIS = '#6d7a7f';
export const COTA = '#1b5fbf';
export const ROJO = '#c4281b';

export const rect = (x: number, y: number, w: number, h: number, e: Trazo = {}): Prim =>
  ({ t: 'poli', pts: [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], trazo: TINTA, grosor: 0.2, ...e });
export const linea = (x1: number, y1: number, x2: number, y2: number, e: Trazo = {}): Prim =>
  ({ t: 'linea', x1, y1, x2, y2, trazo: TINTA, grosor: 0.2, ...e });
export const texto = (x: number, y: number, s: string, tam = 2.6, e: Partial<Extract<Prim, { t: 'texto' }>> = {}): Prim =>
  ({ t: 'texto', x, y, s, tam, ...e });

// Anchos de Helvetica (milésimas de em); lo que falta se toma como 556.
const ANCHOS: Record<string, number> = {};
const poner = (cs: string, n: number) => { for (const c of cs) ANCHOS[c] = n; };
poner('ijlíìï¡|', 222); poner(" ft.,:;!/\\I[]()'Í", 278); poner('r-“”', 333); poner('cksvxyzçJ', 500);
poner('ABEKPSVXYÁÉ&', 667); poner('CDHNRUÑÚw', 722); poner('GOQÓ', 778); poner('mM', 833); poner('W', 944); poner('FTLZ', 611); poner('×+=', 584); poner('%', 889);

export function anchoTexto(s: string, tam: number, negrita = false): number {
  let n = 0;
  for (const c of s) n += ANCHOS[c] ?? 556;
  return (n / 1000) * tam * (negrita ? 1.07 : 1);
}

export function recortar(s: string, ancho: number, tam: number, negrita = false): string {
  if (anchoTexto(s, tam, negrita) <= ancho) return s;
  let r = s;
  while (r.length > 1 && anchoTexto(`${r}...`, tam, negrita) > ancho) r = r.slice(0, -1);
  return `${r.trimEnd()}...`;
}

export function partirLineas(s: string, ancho: number, tam: number, negrita = false): string[] {
  const lineas: string[] = [];
  let actual = '';
  for (const palabra of s.split(/\s+/)) {
    const prueba = actual ? `${actual} ${palabra}` : palabra;
    if (actual && anchoTexto(prueba, tam, negrita) > ancho) { lineas.push(actual); actual = palabra; } else actual = prueba;
  }
  if (actual) lineas.push(actual);
  return lineas;
}

/** Escribe un párrafo y devuelve la coordenada donde termina. */
export function parrafo(out: Prim[], x: number, y: number, s: string, ancho: number, tam: number, e: Partial<Extract<Prim, { t: 'texto' }>> = {}): number {
  for (const l of partirLineas(s, ancho, tam, e.negrita)) { out.push(texto(x, y + tam, l, tam, e)); y += tam * 1.35; }
  return y;
}

const marca = (out: Prim[], x: number, y: number) => out.push(linea(x - 0.8, y + 0.8, x + 0.8, y - 0.8, { trazo: COTA, grosor: 0.3 }));

/** Cadena de cotas horizontal. `v` son posiciones en mm reales; `ref` es el borde del dibujo. */
export function cotasH(out: Prim[], v: number[], x0: number, esc: number, y: number, ref: number, fmt: (n: number) => string, tam = 2.3) {
  const px = v.map((n) => x0 + n * esc);
  if (px.length < 2) return;
  const est = { trazo: COTA, grosor: 0.13 };
  out.push(linea(px[0], y, px.at(-1)!, y, est));
  px.forEach((x) => { out.push(linea(x, ref + Math.sign(y - ref) * 1, x, y + Math.sign(y - ref) * 1, est)); marca(out, x, y); });
  let bajo = false;
  for (let i = 1; i < px.length; i++) {
    const s = fmt(v[i] - v[i - 1]);
    const cabe = anchoTexto(s, tam) < px[i] - px[i - 1] - 1;
    bajo = cabe ? false : !bajo;
    // Si no cabe entre las marcas, baja debajo de la línea para no encimarse.
    out.push(texto((px[i] + px[i - 1]) / 2, cabe ? y - 0.7 : y + (bajo ? tam + 0.6 : tam * 2 + 0.8), s, tam, { ancla: 'middle', color: COTA }));
  }
}

/** Cadena de cotas vertical. `v` va de arriba a abajo del papel. Texto horizontal al lado de la línea. */
export function cotasV(out: Prim[], v: number[], y0: number, esc: number, x: number, ref: number, fmt: (n: number) => string, tam = 2.3, girado = false) {
  const py = v.map((n) => y0 + n * esc);
  if (py.length < 2) return;
  const est = { trazo: COTA, grosor: 0.13 };
  const s = Math.sign(x - ref);
  out.push(linea(x, py[0], x, py.at(-1)!, est));
  py.forEach((y) => { out.push(linea(ref + s, y, x + s, y, est)); marca(out, x, y); });
  let previo = -Infinity;
  for (let i = 1; i < py.length; i++) {
    const medio = (py[i] + py[i - 1]) / 2;
    const t = fmt(v[i] - v[i - 1]);
    if (girado) { out.push(texto(x - 0.7, medio, t, tam, { ancla: 'middle', rot: -90, color: COTA })); continue; }
    const y = Math.max(medio + tam * 0.35, previo + tam * 0.95);
    previo = y;
    out.push(texto(x + s * 1.3, y, t, tam, { ancla: s > 0 ? 'start' : 'end', color: COTA }));
  }
}

export interface Columna { titulo: string; ancho: number; alin?: 'start' | 'middle' | 'end' }

/** Dibuja una tabla y devuelve las filas que no cupieron. */
export function tabla(out: Prim[], x: number, y: number, cols: Columna[], filas: string[][], yMax: number, tam = 2.7): { y: number; resto: string[][] } {
  const ancho = cols.reduce((s, c) => s + c.ancho, 0);
  const alto = tam * 2.1;
  const celda = (s: string, c: Columna, cx: number, cy: number, negrita = false) => {
    const px = c.alin === 'end' ? cx + c.ancho - 1.5 : c.alin === 'middle' ? cx + c.ancho / 2 : cx + 1.5;
    out.push(texto(px, cy + alto * 0.66, recortar(s, c.ancho - 2.5, tam, negrita), tam, { ancla: c.alin ?? 'start', negrita }));
  };
  const fila = (vals: string[], negrita = false) => { let cx = x; cols.forEach((c, i) => { celda(vals[i] ?? '', c, cx, y, negrita); cx += c.ancho; }); };
  out.push(rect(x, y, ancho, alto, { relleno: '#e6ebea', trazo: undefined }));
  fila(cols.map((c) => c.titulo), true);
  y += alto;
  out.push(linea(x, y, x + ancho, y, { grosor: 0.35 }));
  let i = 0;
  for (; i < filas.length && y + alto <= yMax; i++) {
    fila(filas[i]);
    y += alto;
    out.push(linea(x, y, x + ancho, y, { trazo: '#c3cccb', grosor: 0.12 }));
  }
  return { y, resto: filas.slice(i) };
}
