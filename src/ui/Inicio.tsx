import { useMemo, useRef, useState } from 'react';
import type { Proyecto } from '../core/tipos';
import { resolver } from '../core/resolver';
import { nuevoId } from '../core/editar';
import { PLANTILLAS, crearProyecto, leerProyecto } from '../core/plantillas';
import { formatear } from '../core/unidades';
import { duplicarProyecto, eliminarProyecto, guardarProyecto, leerMarca, leerTaller, listarProyectos } from '../estado/almacen';
import { dibujarIso } from '../planos/vistas';
import { Lamina } from '../planos/HojaSvg';
import { CampoMedida, Dialogo } from './comunes';
import { irA, irAjustes } from './App';

function Miniatura({ p }: { p: Proyecto }) {
  const prims = useMemo(() => dibujarIso(resolver(p).partes, p, 4, 4, 112, 82, { grosor: 0.35 }), [p]);
  return <Lamina prims={prims} w={120} h={90} etiqueta={`Vista 3D de ${p.nombre}`} />;
}

export function Inicio({ noEncontrado }: { noEncontrado: boolean }) {
  const [proyectos, setProyectos] = useState(listarProyectos);
  const [nuevo, setNuevo] = useState<string | null>(null);
  const [borrar, setBorrar] = useState<Proyecto | null>(null);
  const [error, setError] = useState(noEncontrado ? 'Ese proyecto ya no está en este navegador.' : '');
  const archivo = useRef<HTMLInputElement>(null);
  const marca = useMemo(leerMarca, []);
  const muestras = useMemo(() => PLANTILLAS.map((x) => ({ ...x, muestra: crearProyecto(x.id) })), []);

  const importar = async (f?: File) => {
    if (!f) return;
    try {
      const p = { ...leerProyecto(JSON.parse(await f.text())), id: nuevoId() };
      if (!guardarProyecto(p)) throw new Error('No hay espacio para guardar el proyecto en este navegador.');
      irA(p.id);
    } catch (e) {
      setError(e instanceof SyntaxError ? 'El archivo no es un proyecto de Escuadra o está dañado.' : (e as Error).message);
    }
  };

  return (
    <div className="inicio">
      <header className="cinta">
        <div className="cinta-texto">
          <h1>Escuadra</h1>
          <p>Dibuja el mueble, obtén los planos y córtalo.</p>
        </div>
        <button type="button" className="negocio" onClick={irAjustes}>
          {marca.logo ? <img src={marca.logo.src} alt="" /> : <span className="negocio-inicial" aria-hidden="true">{(marca.negocio.trim()[0] ?? '+').toUpperCase()}</span>}
          <span><strong>{marca.negocio.trim() || 'Tu negocio'}</strong><small>{marca.negocio.trim() || marca.logo ? 'Ajustes del negocio' : 'Agrega tu logo y tus datos'}</small></span>
        </button>
      </header>
      <main>
        {error && <p className="franja error" role="alert">{error}</p>}
        <section aria-labelledby="t-nuevo">
          <h2 id="t-nuevo">Empieza un mueble</h2>
          <ul className="plantillas">
            {muestras.map((x) => (
              <li key={x.id}>
                <button type="button" onClick={() => setNuevo(x.id)}>
                  {x.id === 'vacio' ? <span className="vacio" aria-hidden="true">+</span> : <Miniatura p={x.muestra} />}
                  <strong>{x.nombre}</strong><span>{x.detalle}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
        <section aria-labelledby="t-mis">
          <div className="fila-titulo">
            <h2 id="t-mis">Tus proyectos</h2>
            <button type="button" className="btn" onClick={() => archivo.current!.click()}>Abrir archivo</button>
            <input ref={archivo} type="file" accept=".json,application/json" hidden onChange={(e) => { void importar(e.target.files?.[0]); e.target.value = ''; }} />
          </div>
          {proyectos.length === 0 ? <p className="nota">Todavía no tienes proyectos. Elige un tipo de mueble para crear el primero.</p> : (
            <ul className="proyectos">
              {proyectos.map((p) => (
                <li key={p.id}>
                  <a href={`#/p/${p.id}`}>
                    <Miniatura p={p} />
                    <span><strong>{p.nombre}</strong>
                      <span className="cifras">{formatear(p.medidas.ancho, p.unidad)} × {formatear(p.medidas.alto, p.unidad)} × {formatear(p.medidas.profundidad, p.unidad)} {p.unidad}</span>
                      <span className="nota">Modificado el {new Date(p.modificado).toLocaleDateString('es-MX', { day: 'numeric', month: 'long' })}</span></span>
                  </a>
                  <div className="acciones">
                    <button type="button" className="btn" onClick={() => { duplicarProyecto(p); setProyectos(listarProyectos()); }}>Duplicar</button>
                    <button type="button" className="btn peligro" onClick={() => setBorrar(p)}>Eliminar</button>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <p className="nota">Los proyectos se guardan en este navegador. Para respaldarlos o pasarlos a otro equipo, usa “Guardar archivo” dentro del proyecto.</p>
        </section>
      </main>
      {nuevo && <Nuevo plantilla={nuevo} alCerrar={() => setNuevo(null)} alFallar={setError} />}
      {borrar && (
        <Dialogo titulo={`¿Eliminar “${borrar.nombre}”?`} alCerrar={() => setBorrar(null)}
          acciones={<button type="button" className="btn primario rojo" onClick={() => { eliminarProyecto(borrar.id); setProyectos(listarProyectos()); setBorrar(null); }}>Eliminar proyecto</button>}>
          <p>Se borra de este navegador y no se puede recuperar.</p>
        </Dialogo>
      )}
    </div>
  );
}

function Nuevo({ plantilla, alCerrar, alFallar }: { plantilla: string; alCerrar: () => void; alFallar: (s: string) => void }) {
  const taller = useMemo(leerTaller, []);
  const base = PLANTILLAS.find((x) => x.id === plantilla)!;
  const [nombre, setNombre] = useState(base.id === 'vacio' ? '' : base.nombre);
  const [m, setM] = useState(base.medidas);
  const crear = () => {
    const p = crearProyecto(plantilla, nombre, taller, m);
    if (guardarProyecto(p)) irA(p.id); else { alFallar('El navegador no permite guardar. Revisa el espacio disponible o sal del modo privado.'); alCerrar(); }
  };
  const campo = (k: keyof typeof m, e: string) => <CampoMedida etiqueta={e} valor={m[k]} unidad={taller.unidad} min={50} max={6000} alCambiar={(v) => setM((s) => ({ ...s, [k]: v }))} />;
  return (
    <Dialogo titulo={base.id === 'vacio' ? 'Mueble desde cero' : `Nuevo ${base.nombre.toLowerCase()}`} alCerrar={alCerrar}
      acciones={<button type="button" className="btn primario" onClick={crear}>Crear proyecto</button>}>
      <div className="campo"><label htmlFor="nombre">Nombre</label><input id="nombre" value={nombre} placeholder="Ej. Buró recámara principal" onChange={(e) => setNombre(e.target.value)} /></div>
      <div className="tres">{campo('ancho', 'Ancho')}{campo('alto', 'Alto')}{campo('profundidad', 'Profundidad')}</div>
      <p className="nota">Son las medidas totales por fuera, con cubierta y puertas incluidas. Puedes cambiarlas después.</p>
    </Dialogo>
  );
}
