import { useEffect, useState } from 'react';
import { abrirProyecto, prepararEjemplo } from '../estado/almacen';
import { Inicio } from './Inicio';
import { Editor } from './Editor';

prepararEjemplo();
const leerRuta = () => location.hash.match(/^#\/p\/(.+)$/)?.[1] ?? null;

export function App() {
  const [id, setId] = useState(leerRuta);
  useEffect(() => {
    const f = () => setId(leerRuta());
    window.addEventListener('hashchange', f);
    return () => window.removeEventListener('hashchange', f);
  }, []);
  const proyecto = id ? abrirProyecto(id) : null;
  useEffect(() => { document.title = proyecto ? `${proyecto.nombre} - Escuadra` : 'Escuadra: diseño de muebles'; });
  return proyecto ? <Editor key={proyecto.id} inicial={proyecto} /> : <Inicio key={id ?? 'inicio'} noEncontrado={!!id} />;
}

export const irA = (id?: string) => { location.hash = id ? `#/p/${id}` : '#/'; };
