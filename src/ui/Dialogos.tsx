import { useState } from 'react';
import type { AccesorioProyecto, Material, Proyecto } from '../core/tipos';
import { ACABADOS, type Acabado, BISAGRAS, BISAGRA_INICIAL, CATALOGO, CATEGORIAS, JALADERAS, JALADERA_INICIAL, SIN_JALADERA, accesorio, categoriaDe, type Categoria } from '../core/accesorios';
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

const RESUMEN_AUTOMATICO = 'La app ya cuenta sola las bisagras, jaladeras y correderas, los tornillos de las uniones, los soportes de repisa, el cubrecanto y el pegamento. Aquí agrega lo demás: patas, tuercas, rondanas, taquetes para fijar a muro, cerraduras, luces, etc.';

/** Catálogo de accesorios: elegir bisagra y jaladera del mueble y agregar lo que la app no cuenta sola. */
export function Accesorios({ p, cambiar, alCerrar }: Props) {
  const [busca, setBusca] = useState('');
  const [cat, setCat] = useState<Categoria | 'todas'>('todas');
  const [propio, setPropio] = useState('');
  const [unidadPropia, setUnidadPropia] = useState('pza');
  const lista = p.accesorios ?? [];
  const normal = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const visibles = CATALOGO.filter((x) => (cat === 'todas' || x.categoria === cat) && (!busca.trim() || normal(`${x.nombre} ${x.detalle ?? ''}`).includes(normal(busca.trim()))));
  const agregar = (x: Omit<AccesorioProyecto, 'id' | 'cantidad' | 'uso'>) => cambiar((s) => {
    const previos = s.accesorios ?? [];
    const ya = previos.find((y) => y.nombre === x.nombre && y.unidad === x.unidad);
    return { ...s, accesorios: ya ? previos.map((y) => (y === ya ? { ...y, cantidad: y.cantidad + 1 } : y)) : [...previos, { ...x, id: nuevoId(), cantidad: 1, uso: '' }] };
  });
  const editar = (id: string, m: Partial<AccesorioProyecto>, g?: string) => cambiar((s) => ({ ...s, accesorios: (s.accesorios ?? []).map((y) => (y.id === id ? { ...y, ...m } : y)) }), g);
  const hay = (t: string) => p.piezas.some((q) => q.tipo === t);
  const cuantos = (nombre: string) => lista.filter((y) => y.nombre === nombre).reduce((n, y) => n + y.cantidad, 0);
  const herrajes = (k: 'bisagra' | 'jaladera', v: string) => cambiar((s) => ({ ...s, herrajesMueble: { ...s.herrajesMueble, [k]: v } }));
  return (
    <Dialogo ancho titulo="Accesorios y herrajes" alCerrar={alCerrar}>
      <p>{RESUMEN_AUTOMATICO}</p>
      {(hay('puerta') || hay('cajon')) && (
        <section><h3>Bisagra y jaladera del mueble</h3>
          <div className="dos tres-col">
            {hay('puerta') && <Selector etiqueta="Bisagra" valor={p.herrajesMueble?.bisagra ?? BISAGRA_INICIAL} opciones={BISAGRAS.map((x) => [x.id, x.nombre])} alCambiar={(v) => herrajes('bisagra', v)} ayuda={accesorio(p.herrajesMueble?.bisagra ?? BISAGRA_INICIAL)?.detalle} />}
            <Selector etiqueta="Color de herrajes" valor={p.herrajesMueble?.acabado ?? 'plateado'} opciones={Object.entries(ACABADOS).map(([k, v]): [string, string] => [k, v.nombre])} alCambiar={(v) => cambiar((s) => ({ ...s, herrajesMueble: { ...s.herrajesMueble, acabado: v as Acabado } }))} />
            <Selector etiqueta="Jaladera" valor={p.herrajesMueble?.jaladera ?? JALADERA_INICIAL} opciones={[...JALADERAS.map((x): [string, string] => [x.id, x.nombre]), [SIN_JALADERA, 'Sin jaladera']]} alCambiar={(v) => herrajes('jaladera', v)} ayuda="Cada puerta o cajón puede llevar otra: elígela al seleccionar la pieza." />
          </div>
        </section>
      )}
      <div className="accesorios">
        <section className="catalogo" aria-labelledby="t-catalogo">
          <h3 id="t-catalogo">Catálogo</h3>
          <div className="campo"><label htmlFor="buscar-accesorio" className="solo-lector">Buscar accesorio</label>
            <input id="buscar-accesorio" type="search" placeholder="Buscar: tuerca, bisagra, 1/4, M6..." value={busca} onChange={(e) => setBusca(e.target.value)} onKeyDown={(e) => e.stopPropagation()} /></div>
          <div className="chips" role="group" aria-label="Tipo de accesorio">
            {[{ id: 'todas' as const, nombre: 'Todos' }, ...CATEGORIAS].map((k) => <button key={k.id} type="button" aria-pressed={cat === k.id} onClick={() => setCat(k.id)}>{k.nombre}</button>)}
          </div>
          <ul className="lista-catalogo">
            {visibles.map((x) => {
              const n = cuantos(x.nombre);
              return (
                <li key={x.id}>
                  <span><strong>{x.nombre}</strong>{x.detalle && <small>{x.detalle}</small>}</span>
                  <button type="button" className={`btn${n ? ' agregado' : ''}`} onClick={() => agregar({ catalogoId: x.id, nombre: x.nombre, categoria: x.categoria, unidad: x.unidad })} aria-label={`Agregar ${x.nombre}`}>{n ? `+1 (${formatear(n, 'mm')})` : 'Agregar'}</button>
                </li>
              );
            })}
            {!visibles.length && <li className="nota">No hay nada con ese nombre. Agrégalo abajo como accesorio propio.</li>}
          </ul>
          <form className="propio" onSubmit={(e) => { e.preventDefault(); const n = propio.trim(); if (!n) return; agregar({ nombre: n, categoria: categoriaDe(n), unidad: unidadPropia }); setPropio(''); }}>
            <div className="campo"><label htmlFor="acc-propio">¿No está? Escribe el tuyo</label>
              <input id="acc-propio" value={propio} placeholder="Ej. Jaladera negra mate 224 mm" onChange={(e) => setPropio(e.target.value)} onKeyDown={(e) => e.stopPropagation()} /></div>
            <Selector etiqueta="Se cuenta por" valor={unidadPropia} opciones={[['pza', 'Pieza'], ['par', 'Par'], ['juego', 'Juego'], ['m', 'Metro'], ['caja', 'Caja']]} alCambiar={setUnidadPropia} />
            <button type="submit" className="btn" disabled={!propio.trim()}>Agregar</button>
          </form>
        </section>
        <section className="en-mueble" aria-labelledby="t-agregados">
          <h3 id="t-agregados">Agregados a este mueble</h3>
          {lista.length === 0 ? <p className="nota">Todavía no agregas accesorios. Toca “Agregar” en el catálogo.</p> : (
            <ul>{lista.map((x) => (
              <li key={x.id}>
                <div className="fila-acc"><strong>{x.nombre}</strong><button type="button" className="enlace peligro-enlace" onClick={() => cambiar((s) => ({ ...s, accesorios: (s.accesorios ?? []).filter((y) => y.id !== x.id) }))}>Quitar</button></div>
                <div className="dos desigual-inv">
                  <CampoMedida etiqueta="Cantidad" valor={x.cantidad} unidad={x.unidad as 'mm'} min={x.unidad === 'm' ? 0.1 : 1} max={10000} alCambiar={(v, g) => editar(x.id, { cantidad: x.unidad === 'm' ? Math.round(v * 10) / 10 : Math.max(1, Math.round(v)) }, g)} />
                  <CampoTexto etiqueta="Para qué" valor={x.uso} alCambiar={(v) => editar(x.id, { uso: v.trim() })} />
                </div>
              </li>
            ))}</ul>
          )}
        </section>
      </div>
    </Dialogo>
  );
}
