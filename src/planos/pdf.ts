import type { Hoja } from './dibujo';

const PT = 72 / 25.4;
/** Las fuentes estándar del PDF solo traen caracteres latinos. */
const latino = (s: string) => s.replace(/″/g, '"').replace(/[^\x20-\x7E\xA0-\xFF“”‘’–—•…€]/gu, '?');

/** Documento vectorial, a escala real: imprime sin "ajustar a la página" para poder medir. */
export async function crearPdf(hojas: Hoja[], titulo: string, autor = ''): Promise<Blob> {
  const { jsPDF } = await import('jspdf');
  const { w, h } = hojas[0];
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: [h, w], compress: true });
  doc.setProperties({ title: titulo, creator: 'Escuadra', author: autor });
  doc.setLineJoin('round');
  hojas.forEach((hoja, i) => {
    if (i) doc.addPage([h, w], 'landscape');
    for (const q of hoja.prims) {
      if (q.t === 'texto') {
        doc.setFont('helvetica', q.negrita ? 'bold' : 'normal');
        doc.setFontSize(q.tam * PT);
        doc.setTextColor(q.color ?? '#1b2a30');
        const s = latino(q.s);
        // Se alinea a mano: jsPDF no combina bien `align` con giro.
        const ancho = doc.getTextWidth(s);
        const d = q.ancla === 'middle' ? ancho / 2 : q.ancla === 'end' ? ancho : 0;
        if (q.rot) doc.text(s, q.x, q.y + d, { angle: -q.rot });
        else doc.text(s, q.x - d, q.y);
        continue;
      }
      if (q.t === 'imagen') {
        const formato = q.src.startsWith('data:image/jpeg') ? 'JPEG' : 'PNG';
        try { doc.addImage(q.src, formato, q.x, q.y, q.w, q.h, undefined, 'FAST'); } catch { /* un logo dañado no debe impedir el PDF */ }
        continue;
      }
      const conTrazo = !!q.trazo && (q.grosor ?? 0.2) > 0;
      const modo = q.t !== 'linea' && q.relleno ? (conTrazo ? 'FD' : 'F') : 'S';
      if (!conTrazo && modo === 'S') continue;
      if (conTrazo) { doc.setDrawColor(q.trazo!); doc.setLineWidth(q.grosor ?? 0.2); }
      if (q.t !== 'linea' && q.relleno) doc.setFillColor(q.relleno);
      doc.setLineDashPattern(q.guion ? [1.2, 0.8] : [], 0);
      if (q.t === 'linea') doc.line(q.x1, q.y1, q.x2, q.y2);
      else if (q.t === 'circulo') doc.circle(q.x, q.y, q.r, modo);
      else {
        const [a, ...r] = q.pts;
        doc.lines(r.map(([x, y], k) => [x - q.pts[k][0], y - q.pts[k][1]]), a[0], a[1], [1, 1], modo, true);
      }
    }
  });
  return doc.output('blob');
}
