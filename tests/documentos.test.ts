import { mkdirSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { calcular } from '../src/core/calcular';
import { PLANTILLAS, crearProyecto } from '../src/core/plantillas';
import { generarHojas, SECCIONES } from '../src/planos/paginas';
import type { Marca } from '../src/core/tipos';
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
        const pts = q.t === 'poli' ? q.pts : q.t === 'linea' ? [[q.x1, q.y1], [q.x2, q.y2]] : q.t === 'imagen' ? [[q.x, q.y], [q.x + q.w, q.y + q.h]] : [[q.x, q.y]];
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

  it('firma los documentos con el logo y los datos del negocio', async () => {
    const marca: Marca = {
      negocio: 'Carpintería de Prueba', responsable: 'Ana Pérez', telefono: '55 1234 5678', correo: 'ana@ejemplo.com', direccion: 'Calle 1, Centro', sitio: '@prueba',
      pie: 'Diseño propiedad de Carpintería de Prueba.', color: '#1b5fbf',
      logo: { src: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAQAAAACCAYAAAB/qH1jAAAAEklEQVR4nGM4oiH9HxkzoAsAABDREDG9TG0+AAAAAElFTkSuQmCC', w: 4, h: 2 },
    };
    const p = { ...crearProyecto('buro'), ficha: { cliente: 'Luis Gómez', folio: 'F-0042', acabado: 'Laca mate', notas: 'Entregar armado.' } };
    const hojas = generarHojas(calcular(p), marca);
    expect(hojas[0].seccion).toBe('Ficha técnica');
    for (const h of hojas) {
      const textos = h.prims.flatMap((q) => (q.t === 'texto' ? [q.s] : []));
      expect(h.prims.some((q) => q.t === 'imagen'), h.titulo).toBe(true);
      expect(textos).toContain('Carpintería de Prueba');
      expect(textos.some((t) => t.includes('Luis Gómez'))).toBe(true);
      expect(textos).toContain(marca.pie);
      for (const q of h.prims) if (q.t === 'imagen') {
        // El logo no se deforma.
        expect(q.w / q.h).toBeCloseTo(2, 5);
        expect(q.x + q.w).toBeLessThanOrEqual(h.w);
        expect(q.y + q.h).toBeLessThanOrEqual(h.h);
      }
    }
    const portada = hojas[0].prims.flatMap((q) => (q.t === 'texto' ? [q.s] : []));
    for (const t of ['Laca mate', 'Entregar armado.']) expect(portada.some((s) => s.includes(t)), t).toBe(true);
    const pdf = Buffer.from(await (await crearPdf(hojas, p.nombre, marca.negocio)).arrayBuffer()).toString('latin1');
    expect(pdf.match(/\/Type \/Page\b/g)).toHaveLength(hojas.length);
    expect(pdf).toMatch(/\/Subtype \/Image/);
    if (salida) { mkdirSync(salida, { recursive: true }); writeFileSync(`${salida}/buro-con-marca.pdf`, Buffer.from(pdf, 'latin1')); }
  });
});
