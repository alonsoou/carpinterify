import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Proyecto, TipoPieza } from '../core/tipos';
import { calcular } from '../core/calcular';
import { resolver } from '../core/resolver';
import { MOVIBLES, agregarPieza, duplicarPieza, moverPieza, quitarPieza } from '../core/editar';
import { NOMBRES_TIPO } from '../core/valores';
import { descargar, duplicarProyecto, nombreArchivo, useProyecto } from '../estado/almacen';
import type { Vista } from '../planos/vistas';
import { Lienzo, type ControlLienzo } from './Lienzo';
import { Propiedades } from './Propiedades';
import { Accesorios, Materiales, Reglas } from './Dialogos';
import { ArmadoColumnas } from './Armado';
import { Cortes, Planos } from './Resultados';
import { CampoTexto, IconoPieza } from './comunes';
import { irA } from './App';

const Vista3D = lazy(() => import('./Vista3D'));

const BIBLIOTECA: { titulo: string; tipos: TipoPieza[] }[] = [
  { titulo: 'Cuerpo', tipos: ['costado', 'cubierta', 'base', 'respaldo'] },
  { titulo: 'Interior', tipos: ['division', 'repisa'] },
  { titulo: 'Frentes', tipos: ['puerta', 'cajon'] },
  { titulo: 'Apoyos', tipos: ['zoclo', 'travesano', 'patas', 'faldones'] },
];
/** Lugares que se prueban al agregar con un toque, hasta hallar uno libre. */
const LUGARES: Partial<Record<TipoPieza, [number, number][]>> = {
  costado: [[0, 0.5]], cubierta: [[0.5, 1]], base: [[0.5, 0]], zoclo: [[0.5, 0]],
  division: [[0.5, 0.5], [0.33, 0.5], [0.67, 0.5], [0.5, 0.2]],
  repisa: [[0.5, 0.5], [0.5, 0.35], [0.5, 0.65], [0.5, 0.2], [0.25, 0.5], [0.75, 0.5]],
  cajon: [[0.5, 0.85], [0.5, 0.55], [0.5, 0.3], [0.5, 0.15], [0.25, 0.8], [0.75, 0.8]],
  puerta: [[0.5, 0.5], [0.25, 0.5], [0.75, 0.5], [0.5, 0.2]],
};
type Pestana = 'diseno' | 'cortes' | 'planos';
interface Arrastre { tipo: TipoPieza; x: number; y: number; activo: boolean; u?: number; v?: number }

export function Editor({ inicial }: { inicial: Proyecto }) {
  const { proyecto: p, cambiar, deshacer, rehacer, puedeDeshacer, puedeRehacer, guardado } = useProyecto(inicial);
  const r = useMemo(() => calcular(p), [p]);
  const [pestana, setPestana] = useState<Pestana>('diseno');
  const [vista, setVista] = useState<Vista | '3d'>('frente');
  const [doble, setDoble] = useState(() => window.innerWidth >= 1360);
  const [verDentro, setVerDentro] = useState(false);
  const [seleccion, setSeleccion] = useState<string | null>(null);
  const [dialogo, setDialogo] = useState<'reglas' | 'materiales' | 'accesorios' | 'armado' | null>(null);
  const [panel, setPanel] = useState<'piezas' | 'propiedades' | null>(null);
  const [nota, setNota] = useState('');
  const [arrastre, setArrastre] = useState<Arrastre | null>(null);
  const lienzo = useRef<ControlLienzo>(null);
  const conError = useMemo(() => new Set(r.avisos.filter((a) => a.nivel === 'error').flatMap((a) => a.partes)), [r]);

  useEffect(() => { if (!nota) return; const t = setTimeout(() => setNota(''), 6000); return () => clearTimeout(t); }, [nota]);
  useEffect(() => { if (seleccion && !p.piezas.some((q) => q.id === seleccion)) setSeleccion(null); }, [p, seleccion]);

  const agregar = (tipo: TipoPieza, u: number, v: number) => {
    const e = agregarPieza(p, tipo, u, v);
    if (e.proyecto !== p) cambiar(() => e.proyecto);
    setSeleccion(e.piezaId ?? null);
    setNota(e.nota ?? '');
  };
  const agregarConToque = (tipo: TipoPieza) => {
    const antes = r.avisos.filter((a) => a.nivel === 'error').length;
    const lugares = LUGARES[tipo] ?? [[0.5, 0.5]];
    const libre = lugares.find(([u, v]) => calcular(agregarPieza(p, tipo, u, v).proyecto).avisos.filter((a) => a.nivel === 'error').length <= antes) ?? lugares[0];
    agregar(tipo, ...libre);
    setPanel(null);
  };
  const quitar = useCallback((id: string) => { cambiar((s) => quitarPieza(s, id)); setSeleccion(null); }, [cambiar]);
  const duplicar = useCallback((id: string) => {
    const e = duplicarPieza(p, id);
    if (e.proyecto !== p) cambiar(() => e.proyecto);
    if (e.piezaId) setSeleccion(e.piezaId);
    setNota(e.nota ?? '');
  }, [cambiar, p]);

  // Atajos de teclado
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, select, textarea, dialog')) return;
      const ctrl = e.ctrlKey || e.metaKey;
      if (ctrl && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) rehacer(); else deshacer(); }
      else if (ctrl && e.key.toLowerCase() === 'y') { e.preventDefault(); rehacer(); }
      else if (pestana !== 'diseno') return;
      else if (e.key === 'Escape') setSeleccion(null);
      else if (seleccion && ctrl && e.key.toLowerCase() === 'd') { e.preventDefault(); duplicar(seleccion); }
      else if (seleccion && (e.key === 'Delete' || e.key === 'Backspace')) { e.preventDefault(); quitar(seleccion); }
      else if (seleccion && e.key.startsWith('Arrow')) {
        const q = p.piezas.find((x) => x.id === seleccion);
        if (!q || !MOVIBLES.includes(q.tipo)) return;
        e.preventDefault();
        const du = { ArrowLeft: -1, ArrowRight: 1 }[e.key] ?? 0;
        const dv = { ArrowDown: -1, ArrowUp: 1 }[e.key] ?? 0;
        cambiar((s) => moverPieza(s, q.id, q.ancla.u + (du * s.cuadricula) / s.medidas.ancho, q.ancla.v + (dv * s.cuadricula) / s.medidas.alto), `flechas-${q.id}`);
      }
    };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, [pestana, seleccion, p, cambiar, deshacer, rehacer, duplicar, quitar]);

  // Arrastre desde la biblioteca (con eventos de puntero: sirve igual con mouse, dedo o lápiz)
  const ubicar = (x: number, y: number) => {
    const f = lienzo.current?.aFraccion(x, y);
    if (f) return f;
    const tresD = document.elementFromPoint(x, y)?.closest('.tres-d');
    return tresD ? { u: 0.5, v: 0.5 } : null;
  };
  const bibliotecaProps = (tipo: TipoPieza) => ({
    onPointerDown: (e: React.PointerEvent) => { if (e.button === 0) { e.currentTarget.setPointerCapture(e.pointerId); setArrastre({ tipo, x: e.clientX, y: e.clientY, activo: false }); } },
    onPointerMove: (e: React.PointerEvent) => {
      if (!arrastre) return;
      const activo = arrastre.activo || Math.hypot(e.clientX - arrastre.x, e.clientY - arrastre.y) > 7;
      if (!activo) return;
      if (panel) setPanel(null);
      setArrastre({ tipo, x: e.clientX, y: e.clientY, activo, ...(ubicar(e.clientX, e.clientY) ?? { u: undefined, v: undefined }) });
    },
    onPointerUp: (e: React.PointerEvent) => {
      if (arrastre?.activo) {
        const f = ubicar(e.clientX, e.clientY);
        if (f) agregar(tipo, f.u, f.v); else setNota('Suelta la pieza dentro del área de diseño.');
      } else if (arrastre) agregarConToque(tipo);
      setArrastre(null);
    },
    onPointerCancel: () => setArrastre(null),
    onKeyDown: (e: React.KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); agregarConToque(tipo); } },
  });
  const previa = useMemo(() => {
    if (!arrastre?.activo || arrastre.u === undefined) return [];
    return resolver(agregarPieza(p, arrastre.tipo, arrastre.u, arrastre.v!, 'previa').proyecto).partes.filter((a) => a.piezaId === 'previa');
  }, [arrastre, p]);

  const errores = r.avisos.filter((a) => a.nivel === 'error').length;
  const avisos = r.avisos.filter((a) => a.nivel === 'aviso').length;
  const tresD = (
    <Suspense fallback={<div className="lienzo tres-d"><p className="nota">Cargando vista 3D...</p></div>}>
      <Vista3D proyecto={p} partes={r.modelo.partes} seleccion={seleccion} conError={conError} alSeleccionar={setSeleccion} />
    </Suspense>
  );

  return (
    <div className="editor">
      <header className="barra">
        <a className="marca" href="#/" aria-label="Ir a tus proyectos"><svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true"><path d="M8 5v22h19v-7H15V5z" fill="currentColor" /></svg></a>
        <CampoTexto oculta clase="nombre-proyecto" etiqueta="Nombre del proyecto" valor={p.nombre} alCambiar={(v) => v.trim() && cambiar((s) => ({ ...s, nombre: v.trim() }))} />
        <nav className="pestanas" aria-label="Partes del proyecto">
          {([['diseno', 'Diseño'], ['cortes', 'Cortes y herrajes'], ['planos', 'Planos y armado']] as [Pestana, string][]).map(([k, n]) => (
            <button key={k} type="button" aria-current={pestana === k ? 'page' : undefined} onClick={() => setPestana(k)}>{n}</button>
          ))}
        </nav>
        <span className={`guardado ${guardado}`} role="status">{guardado === 'guardado' ? 'Guardado' : guardado === 'guardando' ? 'Guardando...' : 'No se pudo guardar: descarga el archivo'}</span>
        <div className="acciones-barra">
          <button type="button" className="btn" disabled={!puedeDeshacer} onClick={deshacer}>Deshacer</button>
          <button type="button" className="btn" disabled={!puedeRehacer} onClick={rehacer}>Rehacer</button>
          <button type="button" className="btn opcional" onClick={() => irA(duplicarProyecto(p).id)}>Duplicar proyecto</button>
          <button type="button" className="btn opcional" onClick={() => descargar(JSON.stringify(p, null, 2), nombreArchivo(p, '.escuadra.json'), 'application/json')}>Guardar archivo</button>
        </div>
      </header>

      {pestana === 'cortes' && <Cortes r={r} alAccesorios={() => setDialogo('accesorios')} />}
      {pestana === 'planos' && <Planos r={r} cambiar={cambiar} />}
      {pestana === 'diseno' && (
        <main className={`mesa${panel ? ` con-${panel}` : ''}`}>
          <aside className="panel izquierda" aria-label="Biblioteca de piezas">
            <button type="button" className="btn armar" onClick={() => { setDialogo('armado'); setPanel(null); }}>
              <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M3 3h18v18H3zM12 3v18M3 9h9M3 15h9" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg>
              <span><strong>Armar por columnas</strong><small>Cajones, puertas y repisas</small></span>
            </button>
            <h2>Piezas</h2>
            <p className="nota">Arrástralas al mueble o tócalas para agregarlas.</p>
            {BIBLIOTECA.map((g) => (
              <section key={g.titulo}><h3>{g.titulo}</h3>
                <div className="biblioteca">{g.tipos.map((t) => <button key={t} type="button" {...bibliotecaProps(t)}><IconoPieza tipo={t} />{NOMBRES_TIPO[t]}</button>)}</div>
              </section>
            ))}
            <h2>En este mueble</h2>
            {p.piezas.length ? (
              <ul className="lista-piezas">{p.piezas.map((q) => {
                const mala = r.avisos.some((a) => a.nivel === 'error' && (a.piezaId === q.id || a.partes.some((x) => x === q.id || x.startsWith(`${q.id}:`))));
                return <li key={q.id}><button type="button" aria-pressed={q.id === seleccion} onClick={() => setSeleccion(q.id)}>
                  <span className="muestra" style={{ background: p.materiales.find((m) => m.id === q.materialId)?.color }} />{q.nombre}{mala && <em>Revisar</em>}
                </button></li>;
              })}</ul>
            ) : <p className="nota">Aún no hay piezas.</p>}
            <button type="button" className="btn lleno" onClick={() => setDialogo('materiales')}>Editar materiales</button>
          </aside>

          <section className="centro" aria-label="Área de diseño">
            <div className="barra-vista">
              <div className="segmentos" role="group" aria-label="Vista">
                {([['frente', 'Frente'], ['lado', 'Lado'], ['arriba', 'Arriba'], ['3d', '3D']] as [Vista | '3d', string][]).map(([k, n]) => (
                  <button key={k} type="button" aria-pressed={vista === k} onClick={() => setVista(k)}>{n}</button>
                ))}
              </div>
              {vista !== '3d' && <label className="casilla"><input type="checkbox" checked={doble} onChange={(e) => setDoble(e.target.checked)} /> 3D al lado</label>}
              {vista !== '3d' && <label className="casilla"><input type="checkbox" checked={verDentro} onChange={(e) => setVerDentro(e.target.checked)} /> Ver por dentro</label>}
              <span className="espacio" />
              <button type="button" className="btn solo-tableta" onClick={() => setPanel(panel === 'piezas' ? null : 'piezas')}>Piezas</button>
              <button type="button" className="btn solo-tableta" onClick={() => setPanel(panel === 'propiedades' ? null : 'propiedades')}>Propiedades</button>
            </div>
            <div className={`vistas${doble && vista !== '3d' ? ' doble' : ''}`}>
              {vista === '3d' ? tresD : <>
                <Lienzo proyecto={p} partes={r.modelo.partes} vista={vista} seleccion={seleccion} conError={conError} verDentro={verDentro} previa={previa} control={lienzo}
                  alSeleccionar={setSeleccion}
                  alMover={(id, u, v, grupo) => cambiar((s) => moverPieza(s, id, u, v), grupo)}
                  alMedir={(k, mm, g) => cambiar((s) => ({ ...s, medidas: { ...s.medidas, [k]: mm } }), g)} />
                {doble && tresD}
              </>}
              {nota && <p className="aviso-flotante" role="status">{nota}</p>}
            </div>
            <details className={`revision ${errores ? 'error' : avisos ? 'aviso' : 'bien'}`} open={errores > 0 || undefined}>
              <summary>{!p.piezas.length ? 'Agrega piezas para revisar el diseño' : errores ? `${errores} ${errores === 1 ? 'error' : 'errores'} por corregir${avisos ? ` y ${avisos} ${avisos === 1 ? 'recomendación' : 'recomendaciones'}` : ''}` : avisos ? `Las piezas encajan. ${avisos} ${avisos === 1 ? 'recomendación' : 'recomendaciones'}` : 'Las piezas encajan. Sin choques ni medidas imposibles'}</summary>
              {r.avisos.length > 0 && <ul>{r.avisos.map((a, i) => (
                <li key={i} className={a.nivel}><span><strong>{a.mensaje}</strong> {a.ayuda}</span>{a.piezaId && <button type="button" className="btn" onClick={() => setSeleccion(a.piezaId!)}>Ver pieza</button>}</li>
              ))}</ul>}
            </details>
          </section>

          <aside className="panel derecha" aria-label="Propiedades">
            {seleccion && <button type="button" className="enlace volver" onClick={() => setSeleccion(null)}>Ver medidas del mueble</button>}
            <Propiedades r={r} seleccion={seleccion} cambiar={cambiar} alDuplicar={duplicar} alQuitar={quitar} alAbrir={setDialogo} />
          </aside>
        </main>
      )}
      {arrastre?.activo && <div className="fantasma" style={{ left: arrastre.x, top: arrastre.y }}><IconoPieza tipo={arrastre.tipo} />{NOMBRES_TIPO[arrastre.tipo]}</div>}
      {dialogo === 'reglas' && <Reglas p={p} cambiar={cambiar} alCerrar={() => setDialogo(null)} />}
      {dialogo === 'materiales' && <Materiales p={p} cambiar={cambiar} alCerrar={() => setDialogo(null)} />}
      {dialogo === 'accesorios' && <Accesorios p={p} cambiar={cambiar} alCerrar={() => setDialogo(null)} />}
      {dialogo === 'armado' && <ArmadoColumnas p={p} cambiar={cambiar} alCerrar={() => setDialogo(null)} />}
    </div>
  );
}
