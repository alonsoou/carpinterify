/** Guardado local (en este navegador) e historial de cambios. */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Marca, Proyecto } from '../core/tipos';
import { crearProyecto, leerProyecto, tallerInicial, type Taller } from '../core/plantillas';
import { nuevoId } from '../core/editar';

const PREFIJO = 'escuadra.proyecto.';
const TALLER = 'escuadra.taller';
const INICIADO = 'escuadra.iniciado';
const MARCA = 'escuadra.marca';

export const marcaInicial = (): Marca => ({ negocio: '', responsable: '', telefono: '', correo: '', direccion: '', sitio: '', pie: '', color: '#1b2a30' });

/** Datos del negocio que firman los documentos. */
export function leerMarca(): Marca {
  const base = marcaInicial();
  try {
    const m = JSON.parse(localStorage.getItem(MARCA) ?? 'null') as Partial<Marca> | null;
    if (!m || typeof m !== 'object') return base;
    const r = { ...base };
    for (const k of Object.keys(base) as (keyof Marca)[]) if (typeof m[k] === 'string') (r[k] as string) = m[k] as string;
    if (m.logo && typeof m.logo.src === 'string' && /^data:image\/(png|jpeg);base64,/.test(m.logo.src) && m.logo.w > 0 && m.logo.h > 0) r.logo = m.logo;
    return r;
  } catch { return base; }
}

/** Devuelve false si el navegador no dejó guardar, casi siempre por un logo muy pesado. */
export function guardarMarca(m: Marca): boolean {
  try { localStorage.setItem(MARCA, JSON.stringify(m)); return true; } catch { return false; }
}


export function listarProyectos(): Proyecto[] {
  const r: Proyecto[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (!k?.startsWith(PREFIJO)) continue;
    try { r.push(leerProyecto(JSON.parse(localStorage.getItem(k)!))); } catch { /* un proyecto dañado no debe tapar a los demás */ }
  }
  return r.sort((a, b) => b.modificado - a.modificado);
}

export function abrirProyecto(id: string): Proyecto | null {
  try {
    const t = localStorage.getItem(PREFIJO + id);
    return t ? leerProyecto(JSON.parse(t)) : null;
  } catch { return null; }
}

/** Devuelve false si el navegador no dejó guardar (sin espacio o modo privado). */
export function guardarProyecto(p: Proyecto): boolean {
  try { localStorage.setItem(PREFIJO + p.id, JSON.stringify(p)); return true; } catch { return false; }
}

export const eliminarProyecto = (id: string) => localStorage.removeItem(PREFIJO + id);

export function duplicarProyecto(p: Proyecto): Proyecto {
  const ahora = Date.now();
  const copia = { ...structuredClone(p), id: nuevoId(), nombre: `${p.nombre} (copia)`, creado: ahora, modificado: ahora };
  guardarProyecto(copia);
  return copia;
}

export function leerTaller(): Taller {
  const base = tallerInicial();
  try {
    const t = JSON.parse(localStorage.getItem(TALLER) ?? 'null') as Partial<Taller> | null;
    return t ? { ...base, ...t, reglas: { ...base.reglas, ...t.reglas } } : base;
  } catch { return base; }
}

export function guardarTaller(p: Proyecto): boolean {
  const t: Taller = { reglas: p.reglas, materiales: p.materiales, uniones: p.uniones, unidad: p.unidad, papel: p.papel };
  try { localStorage.setItem(TALLER, JSON.stringify(t)); return true; } catch { return false; }
}

/** La primera vez deja un buró de ejemplo para probar. */
export function prepararEjemplo() {
  try {
    if (localStorage.getItem(INICIADO)) return;
    localStorage.setItem(INICIADO, '1');
    guardarProyecto(crearProyecto('buro', 'Buró de ejemplo'));
  } catch { /* sin almacenamiento: la app funciona, pero no guarda */ }
}

export type EstadoGuardado = 'guardado' | 'guardando' | 'error';
interface Historial { pasado: Proyecto[]; actual: Proyecto; futuro: Proyecto[]; grupo?: string }

export function useProyecto(inicial: Proyecto) {
  const [h, setH] = useState<Historial>({ pasado: [], actual: inicial, futuro: [] });
  const [guardado, setGuardado] = useState<EstadoGuardado>('guardado');
  const ultimo = useRef(inicial);
  const pendiente = useRef(false);

  /** `grupo` junta cambios seguidos (un arrastre) en un solo paso de deshacer. */
  const cambiar = useCallback((f: (p: Proyecto) => Proyecto, grupo?: string) => {
    setH((s) => {
      const nuevo = f(s.actual);
      if (nuevo === s.actual) return s;
      const actual = { ...nuevo, modificado: Date.now() };
      if (grupo && grupo === s.grupo) return { ...s, actual };
      return { pasado: [...s.pasado.slice(-79), s.actual], actual, futuro: [], grupo };
    });
  }, []);
  const deshacer = useCallback(() => setH((s) => (s.pasado.length ? { pasado: s.pasado.slice(0, -1), actual: s.pasado.at(-1)!, futuro: [s.actual, ...s.futuro] } : s)), []);
  const rehacer = useCallback(() => setH((s) => (s.futuro.length ? { pasado: [...s.pasado, s.actual], actual: s.futuro[0], futuro: s.futuro.slice(1) } : s)), []);

  useEffect(() => {
    if (h.actual === ultimo.current) return;
    ultimo.current = h.actual;
    pendiente.current = true;
    setGuardado('guardando');
    const t = setTimeout(() => { pendiente.current = false; setGuardado(guardarProyecto(h.actual) ? 'guardado' : 'error'); }, 350);
    return () => clearTimeout(t);
  }, [h.actual]);

  // Si se cierra la pestaña o se sale del editor antes de guardar, guarda en ese momento.
  useEffect(() => {
    const ya = () => { if (pendiente.current) { pendiente.current = false; guardarProyecto(ultimo.current); } };
    window.addEventListener('pagehide', ya);
    return () => { window.removeEventListener('pagehide', ya); ya(); };
  }, []);

  return { proyecto: h.actual, cambiar, deshacer, rehacer, puedeDeshacer: h.pasado.length > 0, puedeRehacer: h.futuro.length > 0, guardado };
}

export function descargar(contenido: Blob | string, nombre: string, tipo = 'text/plain;charset=utf-8') {
  const url = URL.createObjectURL(typeof contenido === 'string' ? new Blob([contenido], { type: tipo }) : contenido);
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export const nombreArchivo = (p: Proyecto, sufijo: string) => `${p.nombre.replace(/[\\/:*?"<>|]/g, '').trim() || 'mueble'}${sufijo}`;
