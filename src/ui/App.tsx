import { useEffect, useState } from 'react';
import { abrirProyecto, prepararEjemplo } from '../estado/almacen';
import { Inicio } from './Inicio';
import { Editor } from './Editor';
import { Ajustes } from './Ajustes';

prepararEjemplo();
const leerRuta = () => location.hash.match(/^#\/p\/(.+)$/)?.[1] ?? null;

export function App() {
  const [id, setId] = useState(leerRuta);
  useEffect(() => {
    const f = () => setId(leerRuta());
    window.addEventListener('hashchange', f);
    return () => window.removeEventListener('hashchange', f);
  }, []);
  const [ajustes, setAjustes] = useState(() => location.hash === '#/ajustes');
  useEffect(() => {
    const f = () => setAjustes(location.hash === '#/ajustes');
    window.addEventListener('hashchange', f);
    return () => window.removeEventListener('hashchange', f);
  }, []);
  const proyecto = id && !ajustes ? abrirProyecto(id) : null;
  useEffect(() => { document.title = ajustes ? 'Ajustes del negocio - Escuadra' : proyecto ? `${proyecto.nombre} - Escuadra` : 'Escuadra: diseño de muebles'; });
  if (ajustes) return <Ajustes />;
  return proyecto ? <Editor key={proyecto.id} inicial={proyecto} /> : <Inicio key={id ?? 'inicio'} noEncontrado={!!id} />;
}

export const irA = (id?: string) => { location.hash = id ? `#/p/${id}` : '#/'; };

let origen = '#/';
/** Abre los ajustes del negocio y recuerda de dónde se vino para regresar ahí. */
export const irAjustes = () => { origen = location.hash && location.hash !== '#/ajustes' ? location.hash : '#/'; location.hash = '#/ajustes'; };
export const volverDeAjustes = () => { location.hash = origen; };
