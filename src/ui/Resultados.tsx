import { useMemo, useState } from 'react';
import type { Resultado } from '../core/calcular';
import { csvCortes, csvHerrajes } from '../core/csv';
import { conUnidad, formatear } from '../core/unidades';
import { descargar, nombreArchivo } from '../estado/almacen';
import { SECCIONES, describirCanto, generarHojas } from '../planos/paginas';
import { crearPdf } from '../planos/pdf';
import { Lamina } from '../planos/HojaSvg';

function Pendientes({ r }: { r: Resultado }) {
  const n = r.avisos.filter((a) => a.nivel === 'error').length;
  return n ? <p className="franja error"><strong>No cortes todavía.</strong> El diseño tiene {n} {n === 1 ? 'error' : 'errores'} por corregir. Revísalos en Diseño.</p> : null;
}

export function Cortes({ r }: { r: Resultado }) {
  const p = r.proyecto;
  const f = (n: number) => formatear(n, p.unidad);
  if (!r.cortes.length) return <div className="resultados"><p>Agrega piezas en Diseño para ver aquí la lista de cortes.</p></div>;
  return (
    <div className="resultados">
      <Pendientes r={r} />
      <div className="fila-titulo"><h2>Lista de cortes</h2><button type="button" className="btn" onClick={() => descargar(csvCortes(r), nombreArchivo(p, ' - cortes.csv'), 'text/csv;charset=utf-8')}>Descargar CSV</button></div>
      <div className="tabla"><table>
        <thead><tr><th>Pieza</th><th>Nombre</th><th className="n">Cantidad</th><th className="n">Largo</th><th className="n">Ancho</th><th className="n">Espesor</th><th>Material</th><th>Cubrecanto</th></tr></thead>
        <tbody>{r.cortes.map((c) => (
          <tr key={c.codigo}><td><b className="letra">{c.codigo}</b></td><td>{c.nombre}</td><td className="n">{c.cantidad}</td><td className="n">{f(c.largo)}</td><td className="n">{f(c.ancho)}</td><td className="n">{f(c.espesor)}</td><td>{p.materiales.find((m) => m.id === c.materialId)?.nombre}</td><td>{describirCanto(c)}</td></tr>
        ))}</tbody>
      </table></div>
      <p className="nota">Medidas en {p.unidad === 'in' ? 'pulgadas' : p.unidad}. El largo sigue la veta. {p.reglas.descontarCanto ? 'Ya se descontó el cubrecanto.' : 'No se descuenta el cubrecanto.'}</p>

      <h2>Hojas que necesitas</h2>
      <div className="tabla"><table>
        <thead><tr><th>Material</th><th className="n">Espesor</th><th className="n">Hoja</th><th className="n">Hojas</th><th className="n">Aprovechamiento</th></tr></thead>
        <tbody>{r.despiece.map((g) => (
          <tr key={`${g.materialId}${g.espesor}`}><td>{p.materiales.find((m) => m.id === g.materialId)?.nombre}{g.noCaben.length > 0 && <span className="texto-error"> No caben: {g.noCaben.map((c) => c.codigo).join(', ')}</span>}</td>
            <td className="n">{f(g.espesor)}</td><td className="n">{f(g.largo)} × {f(g.ancho)}</td><td className="n">{g.hojas.length}</td><td className="n">{Math.round(g.aprovechamiento * 100)} %</td></tr>
        ))}</tbody>
      </table></div>
      <p className="nota">Considera {conUnidad(p.reglas.kerf, p.unidad)} de margen por corte y {conUnidad(p.reglas.refilado, p.unidad)} de refilado por lado. El acomodo dibujado está en Planos, sección Tableros.</p>

      <div className="fila-titulo"><h2>Herrajes y accesorios</h2><button type="button" className="btn" onClick={() => descargar(csvHerrajes(r), nombreArchivo(p, ' - herrajes.csv'), 'text/csv;charset=utf-8')}>Descargar CSV</button></div>
      <div className="tabla"><table>
        <thead><tr><th>Herraje</th><th className="n">Cantidad</th><th>Para</th></tr></thead>
        <tbody>{r.herrajes.map((h) => <tr key={h.nombre}><td>{h.nombre}</td><td className="n">{h.cantidad} {h.unidad}</td><td>{h.uso}</td></tr>)}</tbody>
      </table></div>
    </div>
  );
}

export function Planos({ r }: { r: Resultado }) {
  const hojas = useMemo(() => generarHojas(r), [r]);
  const [estado, setEstado] = useState('');
  const p = r.proyecto;
  if (!hojas.length) return <div className="resultados"><p>Agrega piezas en Diseño para generar los planos.</p></div>;
  const bajar = async () => {
    setEstado('Preparando PDF...');
    try { descargar(await crearPdf(hojas, p.nombre), nombreArchivo(p, '.pdf')); setEstado('PDF descargado.'); } catch { setEstado('No se pudo crear el PDF. Prueba con Imprimir y elige “Guardar como PDF”.'); }
  };
  const { w, h } = hojas[0];
  return (
    <div className="planos">
      <style>{`@page { size: ${w}mm ${h}mm; margin: 0 }`}</style>
      <div className="barra-planos">
        <nav aria-label="Secciones del documento">{SECCIONES.filter((s) => hojas.some((x) => x.seccion === s)).map((s) => (
          <button key={s} type="button" onClick={() => document.getElementById(`s-${s}`)?.scrollIntoView({ block: 'start' })}>{s}</button>
        ))}</nav>
        <span role="status" className="nota">{estado}</span>
        <button type="button" className="btn" onClick={() => window.print()}>Imprimir</button>
        <button type="button" className="btn primario" onClick={() => void bajar()}>Descargar PDF</button>
      </div>
      <Pendientes r={r} />
      <div className="hojas">{hojas.map((x, i) => (
        <section key={i} className="hoja" id={hojas.findIndex((y) => y.seccion === x.seccion) === i ? `s-${x.seccion}` : undefined} style={{ aspectRatio: `${x.w} / ${x.h}` }}>
          <Lamina prims={x.prims} w={x.w} h={x.h} etiqueta={`Hoja ${i + 1}: ${x.titulo}`} />
        </section>
      ))}</div>
    </div>
  );
}
