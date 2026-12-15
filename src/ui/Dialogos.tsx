import { useState } from 'react';
import type { Material, Proyecto } from '../core/tipos';
import { GRUPOS_REGLAS, REGLAS_INICIALES } from '../core/valores';
import { formatear, leerMedida } from '../core/unidades';
import { nuevoId } from '../core/editar';
import { guardarTaller } from '../estado/almacen';
import { CampoMedida, CampoTexto, Dialogo, Selector } from './comunes';

interface Props { p: Proyecto; cambiar: (f: (p: Proyecto) => Proyecto, grupo?: string) => void; alCerrar: () => void }

function GuardarTaller({ p }: { p: Proyecto }) {
  const [listo, setListo] = useState('');
  return <>
    <span role="status" className="nota">{listo}</span>
    <button type="button" className="btn" onClick={() => setListo(guardarTaller(p) ? 'Listo: los proyectos nuevos usarán estos valores.' : 'El navegador no permitió guardar.')}>Usar en proyectos nuevos</button>
  </>;
}

/** Convierte "300, 350, 400" en medidas ordenadas; null si algo no se entiende. */
function leerLista(t: string, p: Proyecto): number[] | null {
  const v = t.split(/[;,](?=\s|$)|;/).map((s) => s.trim()).filter(Boolean).map((s) => leerMedida(s, p.unidad));
  return v.length && v.every((n): n is number => n !== null && n > 0) ? [...new Set(v.map((n) => Math.round(n * 1000) / 1000))].sort((a, b) => a - b) : null;
}

function CampoLista({ etiqueta, valores, p, alCambiar, ayuda }: { etiqueta: string; valores: number[]; p: Proyecto; alCambiar: (v: number[]) => void; ayuda: string }) {
  const [error, setError] = useState('');
  return <CampoTexto etiqueta={`${etiqueta} (${p.unidad})`} valor={valores.map((n) => formatear(n, p.unidad)).join(', ')} ayuda={error || ayuda}
    alCambiar={(t) => { const v = leerLista(t, p); if (v) { setError(''); alCambiar(v); } else setError('No entendí la lista. Separa las medidas con coma y espacio, por ejemplo: 12, 15, 18'); }} />;
}

export function Reglas({ p, cambiar, alCerrar }: Props) {
  const regla = (k: string, v: number | boolean | number[], g?: string) => cambiar((s) => ({ ...s, reglas: { ...s.reglas, [k]: v } }), g);
  return (
    <Dialogo ancho titulo="Holguras y reglas" alCerrar={alCerrar} acciones={<>
      <button type="button" className="btn" onClick={() => cambiar((s) => ({ ...s, reglas: { ...structuredClone(REGLAS_INICIALES), cubierta: s.reglas.cubierta, base: s.reglas.base, frentes: s.reglas.frentes, respaldo: s.reglas.respaldo, fondoCajon: s.reglas.fondoCajon } }))}>Volver a valores iniciales</button>
      <GuardarTaller p={p} />
    </>}>
      <p>Son puntos de partida, no normas. Cámbialos según tus herrajes, tu disco y tu forma de trabajar; el mueble se recalcula al momento.</p>
      {GRUPOS_REGLAS.map((g) => (
        <section key={g.titulo}><h3>{g.titulo}</h3>
          <div className="rejilla-reglas">{g.campos.map((c) => c.esMedida === false
            ? <CampoMedida key={c.clave} etiqueta={c.nombre} valor={p.reglas[c.clave]} unidad={'pzas' as 'mm'} min={0} max={50} alCambiar={(v, g) => regla(c.clave, Math.round(v), g)} ayuda={c.ayuda} />
            : <CampoMedida key={c.clave} etiqueta={c.nombre} valor={p.reglas[c.clave]} unidad={p.unidad} min={c.clave.startsWith('separacion') || c.clave === 'margenUnion' ? 10 : 0} max={5000} alCambiar={(v, g) => regla(c.clave, v, g)} ayuda={c.ayuda} />)}
            {g.titulo === 'Puertas y cajones' && <CampoLista etiqueta="Largos de corredera que consigues" valores={p.reglas.largosCorredera} p={p} alCambiar={(v) => regla('largosCorredera', v)} ayuda="Sepáralos con coma y espacio. La app elige el más largo que cabe." />}
            {g.titulo === 'Corte y tolerancia' && <div className="campo"><label className="casilla"><input type="checkbox" checked={p.reglas.descontarCanto} onChange={(e) => regla('descontarCanto', e.target.checked)} /> Descontar el cubrecanto del corte</label><p className="nota">Actívalo si usas cubrecanto grueso y quieres la medida final exacta.</p></div>}
          </div>
        </section>
      ))}
      <section><h3>Herraje de cada unión</h3>
        <p className="nota">Es lo que aparece en la lista de herrajes. La medida debe corresponder al espesor de tu tablero.</p>
        <div className="rejilla-reglas">{p.uniones.flatMap((u) => u.porPunto.map((h, i) => (
          <CampoTexto key={`${u.id}${i}`} etiqueta={u.nombre} valor={h.nombre} alCambiar={(v) => v.trim() && cambiar((s) => ({ ...s, uniones: s.uniones.map((x) => (x.id === u.id ? { ...x, porPunto: x.porPunto.map((y, j) => (j === i ? { ...y, nombre: v.trim() } : y)) } : x)) }))} />
        )))}</div>
      </section>
    </Dialogo>
  );
}

export function Materiales({ p, cambiar, alCerrar }: Props) {
  const editar = (id: string, m: Partial<Material>) => cambiar((s) => ({ ...s, materiales: s.materiales.map((x) => (x.id === id ? { ...x, ...m } : x)) }));
  const enUso = (id: string) => p.piezas.some((q) => q.materialId === id || q.caja?.materialId === id || q.caja?.fondoMaterialId === id);
  return (
    <Dialogo ancho titulo="Materiales" alCerrar={alCerrar} acciones={<>
      <button type="button" className="btn" onClick={() => cambiar((s) => ({ ...s, materiales: [...s.materiales, { id: nuevoId(), nombre: 'Material nuevo', tipo: 'tablero', espesores: [15], hoja: { largo: 2440, ancho: 1220 }, veta: false, color: '#d8c3a0' }] }))}>Agregar material</button>
      <GuardarTaller p={p} />
    </>}>
      <p>Escribe los espesores reales que te entrega tu proveedor. Un tablero “de 16” puede medir un poco más o menos: si lo mides, los cortes salen exactos.</p>
      {p.materiales.map((m) => (
        <fieldset key={m.id} className="material"><legend><span className="muestra" style={{ background: m.color }} />{m.nombre}</legend>
          <CampoTexto etiqueta="Nombre" valor={m.nombre} alCambiar={(v) => v.trim() && editar(m.id, { nombre: v.trim() })} />
          <Selector etiqueta="Tipo" valor={m.tipo} opciones={[['tablero', 'Tablero u hoja'], ['macizo', 'Madera maciza']]} alCambiar={(v) => editar(m.id, { tipo: v as Material['tipo'] })} />
          <CampoLista etiqueta="Espesores" valores={m.espesores} p={p} alCambiar={(v) => editar(m.id, { espesores: v })} ayuda="Sepáralos con coma y espacio." />
          {m.tipo === 'tablero' ? <>
            <CampoMedida etiqueta="Largo de la hoja" valor={m.hoja.largo} unidad={p.unidad} min={100} alCambiar={(v) => editar(m.id, { hoja: { ...m.hoja, largo: v } })} ayuda="En el sentido de la veta." />
            <CampoMedida etiqueta="Ancho de la hoja" valor={m.hoja.ancho} unidad={p.unidad} min={100} alCambiar={(v) => editar(m.id, { hoja: { ...m.hoja, ancho: v } })} />
          </> : <p className="nota">La madera maciza va en la lista de cortes, pero no en el acomodo de hojas.</p>}
          <div className="campo en-linea">
            <label className="casilla"><input type="checkbox" checked={m.veta} onChange={(e) => editar(m.id, { veta: e.target.checked })} /> Tiene veta</label>
            <label className="casilla">Color <input type="color" value={m.color} onChange={(e) => editar(m.id, { color: e.target.value })} /></label>
            <button type="button" className="btn peligro" disabled={enUso(m.id)} title={enUso(m.id) ? 'Está en uso en este mueble' : undefined} onClick={() => cambiar((s) => ({ ...s, materiales: s.materiales.filter((x) => x.id !== m.id) }))}>{enUso(m.id) ? 'En uso' : 'Eliminar'}</button>
          </div>
        </fieldset>
      ))}
    </Dialogo>
  );
}
