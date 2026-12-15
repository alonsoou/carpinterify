import type { Unidad } from './tipos';

const MM_POR_PULGADA = 25.4;

function mcd(a: number, b: number): number {
  return b ? mcd(b, a % b) : a;
}

/** Pulgadas en fracciones de 1/32, como en el flexómetro. */
function aFraccion(pulgadas: number): string {
  const signo = pulgadas < 0 ? '-' : '';
  const treintaidosavos = Math.round(Math.abs(pulgadas) * 32);
  const entero = Math.floor(treintaidosavos / 32);
  const resto = treintaidosavos % 32;
  if (!resto) return `${signo}${entero}`;
  const k = mcd(resto, 32);
  const fraccion = `${resto / k}/${32 / k}`;
  return entero ? `${signo}${entero} ${fraccion}` : `${signo}${fraccion}`;
}

/** Número sin unidad. Los mm se muestran con un decimal como máximo. */
export function formatear(mm: number, unidad: Unidad): string {
  if (!Number.isFinite(mm)) return '—';
  if (unidad === 'in') return aFraccion(mm / MM_POR_PULGADA);
  const valor = unidad === 'cm' ? mm / 10 : mm;
  const decimales = unidad === 'cm' ? 2 : 1;
  return String(Number(valor.toFixed(decimales)));
}

export function conUnidad(mm: number, unidad: Unidad): string {
  return unidad === 'in' ? `${formatear(mm, unidad)}″` : `${formatear(mm, unidad)} ${unidad}`;
}

/**
 * Interpreta lo que escribe el usuario y devuelve milímetros, o null si no es una medida.
 * Acepta "450", "45,5", "17 3/4", "3/4" y sufijos explícitos: "50 cm", "20 in", `20"`.
 */
export function leerMedida(texto: string, unidad: Unidad): number | null {
  let t = texto.trim().toLowerCase().replace(',', '.');
  let u = unidad;
  const sufijo = t.match(/(mm|cm|in|pulg|"|″)$/);
  if (sufijo) {
    t = t.slice(0, -sufijo[0].length).trim();
    u = sufijo[0] === 'mm' || sufijo[0] === 'cm' ? sufijo[0] : 'in';
  }
  let valor: number;
  const fraccion = t.match(/^(-?)(?:(\d+)[\s-]+)?(\d+)\/(\d+)$/);
  if (fraccion) {
    const [, signo, entero, n, d] = fraccion;
    if (Number(d) === 0) return null;
    valor = (Number(entero ?? 0) + Number(n) / Number(d)) * (signo ? -1 : 1);
  } else if (/^-?(\d+\.?\d*|\.\d+)$/.test(t)) {
    valor = Number(t);
  } else {
    return null;
  }
  return u === 'in' ? valor * MM_POR_PULGADA : u === 'cm' ? valor * 10 : valor;
}
