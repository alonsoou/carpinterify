import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import type { TipoPieza, Unidad } from '../core/tipos';
import { formatear, leerMedida } from '../core/unidades';

interface CampoMedidaProps {
  etiqueta: string;
  valor: number;
  unidad: Unidad;
  alCambiar: (mm: number) => void;
  min?: number;
  max?: number;
  ayuda?: string;
  compacto?: boolean;
  /** Si se pasa, el campo puede ser automático. */
  fijo?: boolean;
  alLiberar?: () => void;
}

/** Campo de medida: acepta decimales, fracciones y unidades escritas a mano. */
export function CampoMedida({ etiqueta, valor, unidad, alCambiar, min = 0, max = 20000, ayuda, compacto, fijo, alLiberar }: CampoMedidaProps) {
  const id = useId();
  const [texto, setTexto] = useState<string | null>(null);
  const [error, setError] = useState('');
  const confirmar = () => {
    if (texto === null) return;
    const mm = leerMedida(texto, unidad);
    if (mm === null) { setError(unidad === 'in' ? 'Escribe un número, por ejemplo 15 3/4' : 'Escribe un número, por ejemplo 450'); return; }
    if (mm < min || mm > max) { setError(`Debe estar entre ${formatear(min, unidad)} y ${formatear(max, unidad)} ${unidad}`); return; }
    setError('');
    setTexto(null);
    if (Math.abs(mm - valor) > 0.01) alCambiar(mm);
  };
  const paso = (s: number) => {
    const base = (texto !== null ? leerMedida(texto, unidad) : null) ?? valor;
    const mm = Math.min(max, Math.max(min, base + s * (unidad === 'in' ? 25.4 / 16 : 1)));
    setTexto(null); setError('');
    alCambiar(mm);
  };
  return (
    <div className={`campo${compacto ? ' campo-compacto' : ''}`}>
      <label htmlFor={id}>{etiqueta}</label>
      <div className={`medida${error ? ' con-error' : ''}`} data-unidad={unidad}>
        <input id={id} inputMode={unidad === 'in' ? 'text' : 'decimal'} autoComplete="off" value={texto ?? formatear(valor, unidad)}
          aria-invalid={!!error} aria-describedby={error || ayuda ? `${id}-n` : undefined}
          onFocus={(e) => e.target.select()}
          onChange={(e) => { setTexto(e.target.value); setError(''); }}
          onBlur={confirmar}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === 'Enter') { confirmar(); (e.target as HTMLInputElement).select(); }
            if (e.key === 'Escape') { setTexto(null); setError(''); }
            if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); paso((e.key === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 10 : 1)); }
          }} />
        <span aria-hidden="true">{unidad}</span>
        {fijo !== undefined && (fijo
          ? <button type="button" className="auto" onClick={() => { setTexto(null); setError(''); alLiberar?.(); }} title="Medida fija. Suéltala para que la app la vuelva a calcular.">Soltar</button>
          : <em title="La calcula la app. Escribe un valor para fijarla.">auto</em>)}
      </div>
      {error ? <p className="nota error" id={`${id}-n`} role="alert">{error}</p> : ayuda ? <p className="nota" id={`${id}-n`}>{ayuda}</p> : null}
    </div>
  );
}

export function Selector({ etiqueta, valor, opciones, alCambiar, ayuda }: { etiqueta: string; valor: string; opciones: [string, string][]; alCambiar: (v: string) => void; ayuda?: string }) {
  const id = useId();
  const falta = !opciones.some((o) => o[0] === valor);
  return (
    <div className="campo">
      <label htmlFor={id}>{etiqueta}</label>
      <select id={id} value={valor} onChange={(e) => alCambiar(e.target.value)}>
        {falta && <option value={valor}>Sin elegir</option>}
        {opciones.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
      </select>
      {ayuda && <p className="nota">{ayuda}</p>}
    </div>
  );
}

/** Campo de texto que confirma al salir, para no llenar el historial letra por letra. */
export function CampoTexto({ etiqueta, valor, alCambiar, ayuda, oculta, clase }: { etiqueta: string; valor: string; alCambiar: (v: string) => void; ayuda?: string; oculta?: boolean; clase?: string }) {
  const id = useId();
  const [t, setT] = useState<string | null>(null);
  const confirmar = () => { if (t !== null && t !== valor) alCambiar(t); setT(null); };
  return (
    <div className={`campo ${clase ?? ''}`}>
      <label htmlFor={id} className={oculta ? 'solo-lector' : undefined}>{etiqueta}</label>
      <input id={id} value={t ?? valor} onChange={(e) => setT(e.target.value)} onBlur={confirmar}
        onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} />
      {ayuda && <p className="nota">{ayuda}</p>}
    </div>
  );
}

export function Dialogo({ titulo, alCerrar, children, acciones, ancho }: { titulo: string; alCerrar: () => void; children: ReactNode; acciones?: ReactNode; ancho?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); }, []);
  return (
    <dialog ref={ref} className={ancho ? 'ancho' : undefined} aria-labelledby={id} onClose={alCerrar} onKeyDown={(e) => e.stopPropagation()}>
      <header><h2 id={id}>{titulo}</h2><button type="button" className="btn" onClick={() => ref.current!.close()}>Cerrar</button></header>
      <div className="dialogo-cuerpo">{children}</div>
      {acciones && <footer>{acciones}</footer>}
    </dialog>
  );
}

/** Ícono: silueta de mueble con la pieza en cuestión resaltada. */
export function IconoPieza({ tipo }: { tipo: TipoPieza }) {
  const fondo = <path d="M6 6h28v28H6z" fill="none" stroke="currentColor" strokeOpacity=".35" strokeWidth="1.5" />;
  const r = (x: number, y: number, w: number, h: number) => <rect key={`${x}-${y}`} x={x} y={y} width={w} height={h} fill="currentColor" />;
  const marco = <rect x="6.5" y="6.5" width="27" height="27" fill="currentColor" fillOpacity=".16" stroke="currentColor" strokeWidth="2" />;
  const dibujo: Record<TipoPieza, ReactNode> = {
    costado: [r(4, 5, 5, 30)], cubierta: [r(4, 4, 32, 5)], base: [r(5, 31, 30, 5)], division: [r(18, 7, 4, 26)], repisa: [r(7, 18, 26, 4)],
    respaldo: marco, puerta: <>{marco}<circle cx="28" cy="20" r="2" fill="currentColor" /></>,
    cajon: <><rect x="6.5" y="9.5" width="27" height="12" fill="currentColor" fillOpacity=".16" stroke="currentColor" strokeWidth="2" /><path d="M16 15.5h8" stroke="currentColor" strokeWidth="2.5" /></>,
    zoclo: [r(8, 30, 24, 6)], travesano: [r(7, 10, 26, 8)], patas: [r(5, 9, 5, 27), r(30, 9, 5, 27)], faldones: [r(9, 8, 22, 6)],
  };
  return <svg viewBox="0 0 40 40" width="40" height="40" aria-hidden="true">{fondo}{dibujo[tipo]}</svg>;
}
