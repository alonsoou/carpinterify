import { CATEGORIAS, categoriaDe } from './accesorios';
import type { Resultado } from './calcular';
import { formatear } from './unidades';

function celda(v: string | number): string {
  let t = String(v);
  // Evita que una hoja de cálculo interprete un nombre como fórmula.
  if (typeof v === 'string' && /^[=+\-@\t\r]/.test(t)) t = `'${t}`;
  return /[",\r\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
}

const aCsv = (filas: (string | number)[][]) => `﻿${filas.map((f) => f.map(celda).join(',')).join('\r\n')}\r\n`;

export function csvCortes({ cortes, proyecto: p }: Resultado): string {
  const n = (mm: number) => formatear(mm, p.unidad);
  return aCsv([
    ['Pieza', 'Nombre', 'Cantidad', `Largo (${p.unidad})`, `Ancho (${p.unidad})`, `Espesor (${p.unidad})`, 'Material', 'Veta', 'Cantos en largo', 'Cantos en ancho'],
    ...cortes.map((c) => [c.codigo, c.nombre, c.cantidad, n(c.largo), n(c.ancho), n(c.espesor),
      p.materiales.find((m) => m.id === c.materialId)?.nombre ?? '', c.veta ? 'A lo largo' : 'Sin veta', c.cantoLargo, c.cantoAncho]),
  ]);
}

export const csvHerrajes = ({ herrajes }: Resultado): string => aCsv([
  ['Tipo', 'Herraje', 'Cantidad', 'Unidad', 'Para'],
  ...herrajes.map((h) => [CATEGORIAS.find((k) => k.id === categoriaDe(h.nombre))?.nombre ?? '', h.nombre, h.cantidad, h.unidad, h.uso]),
]);
