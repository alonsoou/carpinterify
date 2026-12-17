import { useMemo, useState } from 'react';
import type { Proyecto } from '../core/tipos';
import { calcular } from '../core/calcular';
import { ARMADOS_RAPIDOS, NOMBRES_FILA, aplicarArmado, armadoInicial, medirArmado, type Armado as TArmado, type Fila, type TipoFila } from '../core/columnas';
import { dibujarOrtogonal } from '../planos/vistas';
import { Lamina } from '../planos/HojaSvg';
import { CampoMedida, Dialogo } from './comunes';

interface Props { p: Proyecto; cambiar: (f: (p: Proyecto) => Proyecto) => void; alCerrar: () => void }

/** Vista de frente del mueble ya armado, ajustada a un recuadro. */
function Previa({ p }: { p: Proyecto }) {
  const r = useMemo(() => calcular(p), [p]);
  const { ancho, alto } = p.medidas;
  const W = 120;
  const H = 120 * Math.min(1.6, Math.max(0.5, alto / ancho));
  const s = Math.min((W - 8) / ancho, (H - 8) / alto);
  const prims = useMemo(() => dibujarOrtogonal(r.modelo.partes, p, 'frente', (W - ancho * s) / 2, (H - alto * s) / 2, s), [r, p, s, ancho, alto, H]);
  const errores = r.avisos.filter((a) => a.nivel === 'error');
  return (
    <div className="previa-armado">
      <div className="hoja" style={{ aspectRatio: `${W} / ${H}` }}><Lamina prims={prims} w={W} h={H} etiqueta="Vista previa del frente" /></div>
      {errores.length > 0 && <p className="franja error">{errores[0].mensaje}</p>}
    </div>
  );
}

export function ArmadoColumnas({ p, cambiar, alCerrar }: Props) {
  const [a, setA] = useState<TArmado>(() => armadoInicial(p));
  const m = useMemo(() => medirArmado(p, a), [p, a]);
  const previa = useMemo(() => aplicarArmado(p, a), [p, a]);
  const u = p.unidad;

  const col = (i: number, f: (c: TArmado['columnas'][number]) => TArmado['columnas'][number]) => setA((s) => ({ columnas: s.columnas.map((c, k) => (k === i ? f(c) : c)) }));
  const fila = (i: number, j: number, f: (x: Fila) => Fila) => col(i, (c) => ({ ...c, filas: c.filas.map((x, k) => (k === j ? f(x) : x)) }));
  const mover = (i: number, j: number, d: -1 | 1) => col(i, (c) => {
    const filas = [...c.filas];
    [filas[j], filas[j + d]] = [filas[j + d], filas[j]];
    return { ...c, filas };
  });

  return (
    <Dialogo ancho titulo="Armado por columnas" alCerrar={alCerrar} acciones={<>
      <p className="nota aviso-armado">Reemplaza las divisiones, repisas, puertas y cajones actuales. Puedes deshacerlo.</p>
      <button type="button" className="btn primario" disabled={m.avisos.length > 0} onClick={() => { cambiar((s) => aplicarArmado(s, a)); alCerrar(); }}>Aplicar al mueble</button>
    </>}>
      <div className="armado">
        <div className="armado-editor">
          <div className="chips" role="group" aria-label="Armados rápidos">
            {ARMADOS_RAPIDOS.map((x) => <button key={x.nombre} type="button" onClick={() => setA(structuredClone(x.armado))}>{x.nombre}</button>)}
          </div>
          <p className="nota">Las columnas van de izquierda a derecha y las filas de arriba hacia abajo. Entre dos cajones no se pone repisa; entre filas distintas, sí.</p>
          <div className="columnas-armado">
            {a.columnas.map((c, i) => (
              <section key={i} className="columna-armado" aria-label={`Columna ${i + 1}`}>
                <header>
                  <strong>Columna {i + 1}</strong>
                  {a.columnas.length > 1 && <button type="button" className="enlace peligro-enlace" onClick={() => setA((s) => ({ columnas: s.columnas.filter((_, k) => k !== i) }))}>Quitar</button>}
                </header>
                <CampoMedida compacto etiqueta="Ancho libre" valor={c.ancho ?? Math.round(m.anchos[i] * 10) / 10} unidad={u} min={50} max={6000}
                  fijo={c.ancho !== undefined} alCambiar={(v) => col(i, (x) => ({ ...x, ancho: v }))} alLiberar={() => col(i, (x) => ({ ...x, ancho: undefined }))} />
                <ol className="filas-armado">
                  {c.filas.map((f, j) => (
                    <li key={j} className={`fila-${f.tipo}`}>
                      <div className="fila-cabeza">
                        <select aria-label={`Fila ${j + 1} de la columna ${i + 1}`} value={f.tipo} onChange={(e) => fila(i, j, (x) => ({ tipo: e.target.value as TipoFila, alto: x.alto, repisas: e.target.value === 'abierto' ? x.repisas ?? 0 : undefined }))}>
                          {(Object.keys(NOMBRES_FILA) as TipoFila[]).map((t) => <option key={t} value={t}>{NOMBRES_FILA[t]}</option>)}
                        </select>
                        <span className="mini-botones">
                          <button type="button" disabled={j === 0} onClick={() => mover(i, j, -1)} aria-label="Subir fila" title="Subir">↑</button>
                          <button type="button" disabled={j === c.filas.length - 1} onClick={() => mover(i, j, 1)} aria-label="Bajar fila" title="Bajar">↓</button>
                          <button type="button" disabled={c.filas.length === 1} onClick={() => col(i, (x) => ({ ...x, filas: x.filas.filter((_, k) => k !== j) }))} aria-label="Quitar fila" title="Quitar">×</button>
                        </span>
                      </div>
                      <CampoMedida compacto etiqueta="Alto" valor={f.alto ?? Math.round(m.altos[i][j] * 10) / 10} unidad={u} min={40} max={6000}
                        fijo={f.alto !== undefined} alCambiar={(v) => fila(i, j, (x) => ({ ...x, alto: v }))} alLiberar={() => fila(i, j, (x) => ({ ...x, alto: undefined }))} />
                      {f.tipo === 'abierto' && (
                        <label className="repisas-fila">Repisas móviles
                          <select value={f.repisas ?? 0} onChange={(e) => fila(i, j, (x) => ({ ...x, repisas: Number(e.target.value) }))}>
                            {[0, 1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
                          </select>
                        </label>
                      )}
                    </li>
                  ))}
                </ol>
                <div className="agregar-fila">
                  {(Object.keys(NOMBRES_FILA) as TipoFila[]).map((t) => (
                    <button key={t} type="button" className="btn" disabled={c.filas.length >= 12} onClick={() => col(i, (x) => ({ ...x, filas: [...x.filas, { tipo: t, repisas: t === 'abierto' ? 0 : undefined }] }))}>+ {NOMBRES_FILA[t]}</button>
                  ))}
                </div>
              </section>
            ))}
            {a.columnas.length < 6 && (
              <button type="button" className="nueva-columna" onClick={() => setA((s) => ({ columnas: [...s.columnas.map((c) => ({ ...c, ancho: undefined })), { filas: [{ tipo: 'cajon' }] }] }))}>
                <span aria-hidden="true">+</span>Agregar columna
              </button>
            )}
          </div>
          {m.avisos.map((x) => <p key={x} className="franja error">{x}</p>)}
        </div>
        <aside className="armado-previa" aria-label="Vista previa">
          <h3>Así queda</h3>
          <Previa p={previa} />
          <p className="nota">Después puedes ajustar cada pieza: material, jaladera, alto fijo o posición.</p>
        </aside>
      </div>
    </Dialogo>
  );
}
