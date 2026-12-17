import type { Caja, Cara, Pieza, Proyecto, Unidad } from '../core/tipos';
import type { Resultado } from '../core/calcular';
import { MOVIBLES, cambiarPieza, repartirCajones } from '../core/editar';
import { NOMBRES_TIPO, OPCIONES_CONSTRUCCION } from '../core/valores';
import { conUnidad, formatear } from '../core/unidades';
import { codigoDe, medidasCorte } from '../core/cortes';
import { CampoMedida, CampoTexto, Selector } from './comunes';
import { ACABADOS, type Acabado, BISAGRAS, BISAGRA_INICIAL, JALADERAS, JALADERA_INICIAL, SIN_JALADERA, accesorio, bisagraDe } from '../core/accesorios';

interface Props {
  r: Resultado;
  seleccion: string | null;
  cambiar: (f: (p: Proyecto) => Proyecto, grupo?: string) => void;
  alDuplicar: (id: string) => void;
  alQuitar: (id: string) => void;
  alAbrir: (d: 'reglas' | 'materiales' | 'accesorios' | 'armado') => void;
}

export function Propiedades(props: Props) {
  const pieza = props.r.proyecto.piezas.find((q) => q.id === props.seleccion);
  return pieza ? <DePieza key={pieza.id} {...props} q={pieza} /> : <DeMueble {...props} />;
}

function DeMueble({ r, cambiar, alAbrir }: Props) {
  const p = r.proyecto;
  const medida = (k: keyof Proyecto['medidas'], e: string) => (
    <CampoMedida etiqueta={e} valor={p.medidas[k]} unidad={p.unidad} min={50} max={6000} alCambiar={(v, g) => cambiar((s) => ({ ...s, medidas: { ...s.medidas, [k]: v } }), g)} />
  );
  return (
    <div className="propiedades">
      <h2>Mueble</h2>
      <div className="tres">{medida('ancho', 'Ancho')}{medida('alto', 'Alto')}{medida('profundidad', 'Profundidad')}</div>
      <p className="nota">Medidas totales por fuera. Usa las flechitas, la rueda del ratón o las flechas del teclado; con Mayús avanzas de 10 en 10.</p>
      <button type="button" className="btn" onClick={() => alAbrir('armado')}>Armar por columnas</button>
      <h3>Construcción</h3>
      <Selector etiqueta="Unión entre piezas" valor={p.unionId} opciones={p.uniones.map((u) => [u.id, u.nombre])} alCambiar={(v) => cambiar((s) => ({ ...s, unionId: v }))}
        ayuda={p.uniones.find((u) => u.id === p.unionId)?.indicacion} />
      {OPCIONES_CONSTRUCCION.filter((o) => o.clave !== 'fondoCajon' || p.piezas.some((q) => q.tipo === 'cajon')).map((o) => (
        <Selector key={o.clave} etiqueta={o.nombre} valor={p.reglas[o.clave]} opciones={o.opciones} alCambiar={(v) => cambiar((s) => ({ ...s, reglas: { ...s.reglas, [o.clave]: v } }))} />
      ))}
      {p.piezas.some((q) => q.tipo === 'cajon') && (
        <Selector etiqueta="Unión de la caja del cajón" valor={p.unionCajonId} opciones={p.uniones.map((u) => [u.id, u.nombre])} alCambiar={(v) => cambiar((s) => ({ ...s, unionCajonId: v }))} />
      )}
      <div className="botones">
        <button type="button" className="btn" onClick={() => alAbrir('reglas')}>Holguras y reglas</button>
        <button type="button" className="btn" onClick={() => alAbrir('materiales')}>Materiales</button>
      </div>
      <h3>Herrajes y accesorios</h3>
      {p.piezas.some((q) => q.tipo === 'puerta') && <Selector etiqueta="Bisagra" valor={p.herrajesMueble?.bisagra ?? BISAGRA_INICIAL} opciones={BISAGRAS.map((x) => [x.id, x.nombre])} alCambiar={(v) => cambiar((s) => ({ ...s, herrajesMueble: { ...s.herrajesMueble, bisagra: v } }))} />}
      {p.piezas.some((q) => q.tipo === 'puerta' || q.tipo === 'cajon') && <Selector etiqueta="Jaladera" valor={p.herrajesMueble?.jaladera ?? JALADERA_INICIAL} opciones={[...JALADERAS.map((x): [string, string] => [x.id, x.nombre]), [SIN_JALADERA, 'Sin jaladera']]} alCambiar={(v) => cambiar((s) => ({ ...s, herrajesMueble: { ...s.herrajesMueble, jaladera: v } }))} />}
      {p.piezas.some((q) => q.tipo === 'puerta' || q.tipo === 'cajon') && <Selector etiqueta="Color de herrajes" valor={p.herrajesMueble?.acabado ?? 'plateado'} opciones={Object.entries(ACABADOS).map(([k, v]): [string, string] => [k, v.nombre])} alCambiar={(v) => cambiar((s) => ({ ...s, herrajesMueble: { ...s.herrajesMueble, acabado: v as Acabado } }))} />}
      <button type="button" className="btn" onClick={() => alAbrir('accesorios')}>{p.accesorios?.length ? `Accesorios agregados (${p.accesorios.length})` : 'Agregar accesorios'}</button>
      <p className="nota">Tuercas, rondanas, patas, taquetes, cerraduras y todo lo que no cuenta la app sola.</p>
      <h3>Hoja de trabajo</h3>
      <div className="dos">
        <Selector etiqueta="Unidades" valor={p.unidad} opciones={[['mm', 'Milímetros'], ['cm', 'Centímetros'], ['in', 'Pulgadas']]} alCambiar={(v) => cambiar((s) => ({ ...s, unidad: v as Unidad, cuadricula: v === 'in' ? 12.7 : 10 }))} />
        <Selector etiqueta="Papel" valor={p.papel} opciones={[['carta', 'Carta'], ['a4', 'A4']]} alCambiar={(v) => cambiar((s) => ({ ...s, papel: v as 'carta' | 'a4' }))} />
      </div>
      <CampoMedida etiqueta="Paso de la cuadrícula" valor={p.cuadricula} unidad={p.unidad} min={1} max={200} alCambiar={(v, g) => cambiar((s) => ({ ...s, cuadricula: v }), g)} ayuda="Repisas y divisiones se mueven en este paso al arrastrarlas." />
    </div>
  );
}

/** Qué medidas y posiciones puede fijar el usuario en cada tipo de pieza. */
const CAMPOS: Record<Pieza['tipo'], { tam: ('w' | 'h' | 'd')[]; pos: ('x' | 'y' | 'z')[] }> = {
  costado: { tam: ['h', 'd'], pos: ['x', 'y', 'z'] }, division: { tam: ['h', 'd'], pos: ['x', 'y', 'z'] },
  cubierta: { tam: ['w', 'd'], pos: ['x', 'y', 'z'] }, base: { tam: ['w', 'd'], pos: ['x', 'y', 'z'] }, repisa: { tam: ['w', 'd'], pos: ['x', 'y', 'z'] },
  respaldo: { tam: ['w', 'h'], pos: ['x', 'y', 'z'] }, zoclo: { tam: ['w', 'h'], pos: ['x', 'z'] }, travesano: { tam: ['w', 'h'], pos: ['x', 'y', 'z'] },
  puerta: { tam: ['w', 'h'], pos: ['x', 'y'] }, cajon: { tam: ['w', 'h'], pos: ['x', 'y'] }, patas: { tam: ['h'], pos: [] }, faldones: { tam: ['h'], pos: [] },
};
const NOMBRE_TAM = { w: 'Ancho', h: 'Alto', d: 'Fondo' };
const NOMBRE_POS = { x: 'Desde la izquierda', y: 'Desde el piso', z: 'Desde atrás' };
const NOMBRE_CARA: Record<Cara, string> = { 'x-': 'Izquierda', 'x+': 'Derecha', 'y-': 'Abajo', 'y+': 'Arriba', 'z-': 'Atrás', 'z+': 'Frente' };

function DePieza({ r, q, cambiar, alDuplicar, alQuitar }: Props & { q: Pieza }) {
  const p = r.proyecto;
  const partes = r.modelo.partes.filter((a) => a.piezaId === q.id);
  const a = partes[0];
  const editar = (f: (x: Pieza) => Pieza, grupo?: string) => cambiar((s) => cambiarPieza(s, q.id, f), grupo);
  const fijar = (k: keyof Caja, v: number | undefined, grupo?: string) => editar((x) => {
    const fijo = { ...x.fijo };
    if (v === undefined) delete fijo[k]; else fijo[k] = v;
    // El ancla sigue a la posición, porque define en qué hueco vive la pieza.
    const ancla = { ...x.ancla };
    if (v !== undefined && k === 'y' && a) ancla.v = Math.min(0.999, Math.max(0.001, (v + a.caja.h / 2) / p.medidas.alto));
    if (v !== undefined && k === 'x' && a && x.tipo === 'division') ancla.u = Math.min(0.999, Math.max(0.001, (v + a.caja.w / 2) / p.medidas.ancho));
    return { ...x, fijo, ancla };
  }, grupo);
  const mat = p.materiales.find((m) => m.id === q.materialId);
  const espesores = (id: string, actual: number): [string, string][] => {
    const es = p.materiales.find((m) => m.id === id)?.espesores ?? [];
    return [...new Set([...es, actual])].sort((x, y) => x - y).map((e) => [String(e), conUnidad(e, p.unidad)]);
  };
  const cercano = (id: string, e: number) => { const es = p.materiales.find((m) => m.id === id)?.espesores ?? []; return es.length ? es.reduce((x, y) => (Math.abs(y - e) < Math.abs(x - e) ? y : x)) : e; };
  const materiales = (soloTablero = false): [string, string][] => p.materiales.filter((m) => !soloTablero || m.tipo === 'tablero').map((m) => [m.id, m.nombre]);
  const c = CAMPOS[q.tipo];
  // Con dos hojas, el usuario edita el conjunto completo.
  const total = partes.filter((x) => x.rol === 'puerta').length === 2 ? { ...a.caja, w: partes[1].caja.x + partes[1].caja.w - a.caja.x } : a?.caja;
  const carasCanto: Cara[] = a ? (['x-', 'x+', 'y-', 'y+', 'z-', 'z+'] as Cara[]).filter((k) => k[0] !== a.ejeEspesor) : [];
  const avisos = r.avisos.filter((v) => v.piezaId === q.id || v.partes.some((x) => partes.some((y) => y.id === x)));

  return (
    <div className="propiedades">
      <h2>{NOMBRES_TIPO[q.tipo]}</h2>
      {avisos.map((v, i) => <p key={i} className={`franja ${v.nivel}`}><strong>{v.mensaje}</strong> {v.ayuda}</p>)}
      <CampoTexto etiqueta="Nombre" valor={q.nombre} alCambiar={(v) => editar((x) => ({ ...x, nombre: v.trim() || NOMBRES_TIPO[x.tipo] }))} />
      <div className="dos desigual">
        <Selector etiqueta={q.tipo === 'cajon' ? 'Material del frente' : 'Material'} valor={q.materialId} opciones={materiales()} alCambiar={(v) => editar((x) => ({ ...x, materialId: v, espesor: cercano(v, x.espesor) }))} />
        <Selector etiqueta={q.tipo === 'patas' ? 'Sección' : 'Espesor'} valor={String(q.espesor)} opciones={espesores(q.materialId, q.espesor)} alCambiar={(v) => editar((x) => ({ ...x, espesor: Number(v) }))} />
      </div>
      {['costado', 'cubierta', 'base'].includes(q.tipo) && (
        <button type="button" className="enlace" onClick={() => cambiar((s) => ({ ...s, piezas: s.piezas.map((x) => (['respaldo', 'patas', 'faldones'].includes(x.tipo) ? x : { ...x, materialId: q.materialId, espesor: q.espesor })) }))}>Usar este material en todo el mueble</button>
      )}

      {total && <>
        <h3>{q.tipo === 'cajon' ? 'Medidas del frente' : 'Medidas'}</h3>
        <div className="dos">{c.tam.map((k) => <CampoMedida key={k} etiqueta={NOMBRE_TAM[k]} valor={total[k]} unidad={p.unidad} min={1} fijo={q.fijo[k] !== undefined} alCambiar={(v, g) => fijar(k, v, g)} alLiberar={() => fijar(k, undefined)} />)}</div>
        {c.pos.length > 0 && <>
          <h3>Posición</h3>
          <div className="dos">{c.pos.map((k) => <CampoMedida key={k} etiqueta={NOMBRE_POS[k]} valor={total[k]} unidad={p.unidad} min={-5000} fijo={q.fijo[k] !== undefined} alCambiar={(v, g) => fijar(k, v, g)} alLiberar={() => fijar(k, undefined)} />)}</div>
        </>}
      </>}

      {q.tipo === 'repisa' && <Selector etiqueta="Tipo de repisa" valor={q.fija ? 'fija' : 'movil'} opciones={[['movil', 'Móvil, sobre soportes'], ['fija', 'Fija a la estructura']]} alCambiar={(v) => editar((x) => ({ ...x, fija: v === 'fija' }))} ayuda={q.fija ? 'Divide el hueco: puertas y cajones se miden hasta ella.' : 'Queda detrás de las puertas y no divide el hueco.'} />}
      {q.tipo === 'travesano' && <Selector etiqueta="Ubicación" valor={q.ubicacion ?? 'frente'} opciones={[['frente', 'Al frente'], ['atras', 'Atrás']]} alCambiar={(v) => editar((x) => ({ ...x, ubicacion: v as 'frente' | 'atras' }))} />}
      {q.tipo === 'puerta' && <div className="dos">
        <Selector etiqueta="Hojas" valor={String(q.hojas ?? 1)} opciones={[['1', 'Una'], ['2', 'Dos']]} alCambiar={(v) => editar((x) => ({ ...x, hojas: Number(v) as 1 | 2 }))} />
        {q.hojas !== 2 && <Selector etiqueta="Bisagras" valor={q.abre ?? 'izq'} opciones={[['izq', 'A la izquierda'], ['der', 'A la derecha']]} alCambiar={(v) => editar((x) => ({ ...x, abre: v as 'izq' | 'der' }))} />}
      </div>}

      {(q.tipo === 'puerta' || q.tipo === 'cajon') && <Selector etiqueta="Jaladera" valor={q.jaladera ?? ''}
        opciones={[['', `La del mueble (${p.herrajesMueble?.jaladera === SIN_JALADERA ? 'sin jaladera' : accesorio(p.herrajesMueble?.jaladera ?? JALADERA_INICIAL)?.nombre ?? ''})`], ...JALADERAS.map((x): [string, string] => [x.id, x.nombre]), [SIN_JALADERA, 'Sin jaladera']]}
        alCambiar={(v) => editar((x) => ({ ...x, jaladera: v || undefined }))} />}
      {q.tipo === 'puerta' && <Selector etiqueta="Bisagra" valor={q.bisagra ?? ''}
        opciones={[['', `La del mueble (${bisagraDe(p).nombre})`], ...BISAGRAS.map((x): [string, string] => [x.id, x.nombre])]}
        alCambiar={(v) => editar((x) => ({ ...x, bisagra: v || undefined }))} ayuda={q.bisagra ? accesorio(q.bisagra)?.detalle : undefined} />}
      {q.tipo === 'cajon' && q.caja && <>
        <button type="button" className="enlace" onClick={() => cambiar(repartirCajones)}>Repartir todos los cajones por igual</button>
        <h3>Caja del cajón</h3>
        <div className="dos desigual">
          <Selector etiqueta="Paredes" valor={q.caja.materialId} opciones={materiales(true)} alCambiar={(v) => editar((x) => ({ ...x, caja: { ...x.caja!, materialId: v, espesor: cercano(v, x.caja!.espesor) } }))} />
          <Selector etiqueta="Espesor" valor={String(q.caja.espesor)} opciones={espesores(q.caja.materialId, q.caja.espesor)} alCambiar={(v) => editar((x) => ({ ...x, caja: { ...x.caja!, espesor: Number(v) } }))} />
          <Selector etiqueta="Fondo" valor={q.caja.fondoMaterialId} opciones={materiales(true)} alCambiar={(v) => editar((x) => ({ ...x, caja: { ...x.caja!, fondoMaterialId: v, fondoEspesor: cercano(v, x.caja!.fondoEspesor) } }))} />
          <Selector etiqueta="Espesor" valor={String(q.caja.fondoEspesor)} opciones={espesores(q.caja.fondoMaterialId, q.caja.fondoEspesor)} alCambiar={(v) => editar((x) => ({ ...x, caja: { ...x.caja!, fondoEspesor: Number(v) } }))} />
        </div>
        <Selector etiqueta="Corredera" valor={q.caja.corredera ? String(q.caja.corredera) : ''} opciones={[['', `Automática (${conUnidad(r.modelo.correderas[q.id] ?? 0, p.unidad)})`], ...p.reglas.largosCorredera.map((l): [string, string] => [String(l), conUnidad(l, p.unidad)])]}
          alCambiar={(v) => editar((x) => ({ ...x, caja: { ...x.caja!, corredera: v ? Number(v) : undefined } }))} ayuda="En automático se usa la más larga que cabe." />
      </>}

      {['costado', 'cubierta', 'base', 'division', 'repisa', 'zoclo', 'travesano', 'patas', 'faldones'].includes(q.tipo) && !(q.tipo === 'repisa' && !q.fija) && (
        <Selector etiqueta="Unión de esta pieza" valor={q.unionId ?? ''} opciones={[['', `La del mueble (${p.uniones.find((u) => u.id === p.unionId)?.nombre ?? ''})`], ...p.uniones.map((u): [string, string] => [u.id, u.nombre])]} alCambiar={(v) => editar((x) => ({ ...x, unionId: v || undefined }))} />
      )}
      {mat?.tipo === 'tablero' && a && q.tipo !== 'faldones' && q.tipo !== 'patas' && (
        <fieldset><legend>Orillas con cubrecanto</legend>
          {carasCanto.map((k) => <label key={k} className="casilla"><input type="checkbox" checked={a.cantos.includes(k)} onChange={(e) => { const on = e.target.checked; editar((x) => ({ ...x, cantos: on ? [...a.cantos, k] : a.cantos.filter((z) => z !== k) })); }} /> {NOMBRE_CARA[k]}</label>)}
        </fieldset>
      )}
      {mat?.veta && <label className="casilla"><input type="checkbox" checked={!!q.girarVeta} onChange={(e) => { const on = e.target.checked; editar((x) => ({ ...x, girarVeta: on })); }} /> Girar la veta 90°</label>}

      {partes.length > 0 && <>
        <h3>Se corta así</h3>
        <ul className="se-corta">{partes.map((x) => { const m = medidasCorte(x, p); return <li key={x.id}><b>{codigoDe(r.cortes, x.id)}</b><span>{x.nombre}</span><span className="cifras">{formatear(m.largo, p.unidad)} × {formatear(m.ancho, p.unidad)} × {formatear(x.espesor, p.unidad)}</span></li>; })}</ul>
      </>}
      <div className="botones">
        {MOVIBLES.includes(q.tipo) && <button type="button" className="btn" onClick={() => alDuplicar(q.id)}>Duplicar</button>}
        <button type="button" className="btn peligro" onClick={() => alQuitar(q.id)}>Quitar pieza</button>
      </div>
    </div>
  );
}
