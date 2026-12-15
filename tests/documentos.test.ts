import { mkdirSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { calcular } from '../src/core/calcular';
import { PLANTILLAS, crearProyecto } from '../src/core/plantillas';
import { generarHojas, SECCIONES } from '../src/planos/paginas';
import { crearPdf } from '../src/planos/pdf';

// Para revisar los PDF a ojo: define SALIDA_PDF con una carpeta.
const salida = process.env.SALIDA_PDF;

describe('documentos', () => {
  it.each(PLANTILLAS.filter((x) => x.id !== 'vacio').map((x) => x.id))('%s genera todas las secciones y un PDF', async (id) => {
    for (const unidad of ['mm', 'in'] as const) {
      const p = { ...crearProyecto(id), unidad };
      const hojas = generarHojas(calcular(p));
      for (const s of SECCIONES) expect(hojas.some((h) => h.seccion === s)).toBe(true);
      // Nada se dibuja fuera del papel ni con coordenadas inválidas.
      for (const h of hojas) for (const q of h.prims) {
        const pts = q.t === 'poli' ? q.pts : q.t === 'linea' ? [[q.x1, q.y1], [q.x2, q.y2]] : [[q.x, q.y]];
        for (const [x, y] of pts) {
          expect(x, `${h.titulo} ${JSON.stringify(q)}`).toBeGreaterThanOrEqual(0);
          expect(x, `${h.titulo} ${JSON.stringify(q)}`).toBeLessThanOrEqual(h.w);
          expect(y, `${h.titulo} ${JSON.stringify(q)}`).toBeGreaterThanOrEqual(0);
          expect(y, `${h.titulo} ${JSON.stringify(q)}`).toBeLessThanOrEqual(h.h);
        }
      }
      const pdf = Buffer.from(await (await crearPdf(hojas, p.nombre)).arrayBuffer());
      expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
      expect(pdf.toString('latin1').match(/\/Type \/Page\b/g)).toHaveLength(hojas.length);
      if (salida) { mkdirSync(salida, { recursive: true }); writeFileSync(`${salida}/${id}-${unidad}.pdf`, pdf); }
    }
  });
});
