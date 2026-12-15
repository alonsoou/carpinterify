import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import type { TipoPieza, Unidad } from '../core/tipos';
import { formatear, leerMedida } from '../core/unidades';

interface CampoMedidaProps {
  etiqueta: string;
  valor: number;
  unidad: Unidad;
  /** `grupo` junta en un solo paso de deshacer los cambios seguidos con flechas o rueda. */
  alCambiar: (mm: number, grupo?: string) => void;
  min?: number;
  max?: number;
  ayuda?: string;
  compacto?: boolean;
  /** Si se pasa, el campo puede ser automático. */
  fijo?: boolean;
  alLiberar?: () => void;
}

/**
 * Campo de medida: acepta decimales, fracciones y unidades escritas a mano.
 * Se ajusta con las flechitas (dejándolas presionadas avanza solo), con las
 * flechas del teclado o con la rueda del ratón sobre el campo activo o las flechitas.
 */
export function CampoMedida({ etiqueta, valor, unidad, alCambiar, min = 0, max = 20000, ayuda, compacto, fijo, alLiberar }: CampoMedidaProps) {
  const id = useId();
  const [texto, setTexto] = useState<string | null>(null);
  const [error, setError] = useState('');
  const caja = useRef<HTMLDivElement>(null);
  const entrada = useRef<HTMLInputElement>(null);
  // Durante una ráfaga de pasos se suma sobre el último valor enviado, sin esperar a que la app redibuje.
  const rafaga = useRef<{ valor: number; grupo: string; fin: number } | null>(null);
  const repetir = useRef<number | undefined>(undefined);
  const giro = useRef(0);
  const ultimo = useRef({ valor, texto, min, max, unidad, alCambiar });
  ultimo.current = { valor, texto, min, max, unidad, alCambiar };

  const confirmar = () => {
    if (texto === null) return;
    const mm = leerMedida(texto, unidad);
    if (mm === null) { setError(unidad === 'in' ? 'Escribe un número, por ejemplo 15 3/4' : 'Escribe un número, por ejemplo 450'); return; }
    if (mm < min || mm > max) { setError(`Debe estar entre ${formatear(min, unidad)} y ${formatear(max, unidad)} ${unidad}`); return; }
    setError('');
    setTexto(null);
    if (Math.abs(mm - valor) > 0.01) alCambiar(mm);
  };
  const paso = useCallback((s: number) => {
    const u = ultimo.current;
    const ahora = Date.now();
    let r = rafaga.current;
    if (!r || ahora > r.fin) {
      const escrito = u.texto !== null ? leerMedida(u.texto, u.unidad) : null;
      r = { valor: escrito ?? u.valor, grupo: `${id}-${ahora}`, fin: 0 };
    }
    const unidadPaso = u.unidad === 'in' ? 25.4 / 16 : 1;
    // En pulgadas redondea al dieciseisavo para no arrastrar fracciones raras.
    const crudo = r.valor + s * unidadPaso;
    const mm = Math.min(u.max, Math.max(u.min, u.unidad === 'in' ? Math.round(crudo / unidadPaso) * unidadPaso : Math.round(crudo * 1000) / 1000));
    rafaga.current = { valor: mm, grupo: r.grupo, fin: ahora + 900 };
    setTexto(null); setError('');
    if (Math.abs(mm - u.valor) > 0.001) u.alCambiar(mm, r.grupo);
  }, [id]);

  const parar = () => { clearTimeout(repetir.current); repetir.current = undefined; };
  const empezar = (s: number) => (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    e.preventDefault();
    parar();
    paso(s * (e.shiftKey ? 10 : 1));
    // Al dejarlo presionado avanza solo, y acelera después de un rato.
    let n = 0;
    const seguir = () => { n++; paso(s * (e.shiftKey || n > 25 ? 10 : 1)); repetir.current = window.setTimeout(seguir, n > 8 ? 45 : 90); };
    repetir.current = window.setTimeout(seguir, 420);
  };
  useEffect(() => parar, []);

  // La rueda necesita un oyente no pasivo para que no se desplace el panel.
  useEffect(() => {
    const el = caja.current!;
    const rueda = (e: WheelEvent) => {
      const activo = document.activeElement === entrada.current;
      if (!activo && !(e.target as HTMLElement).closest('.pasos')) return;
      e.preventDefault();
      const d = (e.deltaY || e.deltaX) * (e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? 400 : 1);
      // Suma el giro para que un panel táctil no salte de golpe.
      giro.current = Math.sign(giro.current) === Math.sign(d) ? giro.current + d : d;
      if (Math.abs(giro.current) < 30) return;
      giro.current = 0;
      paso((d < 0 ? 1 : -1) * (e.shiftKey ? 10 : 1));
    };
    el.addEventListener('wheel', rueda, { passive: false });
    return () => el.removeEventListener('wheel', rueda);
  }, [paso]);

  return (
    <div className={`campo${compacto ? ' campo-compacto' : ''}`}>
      <label htmlFor={id}>{etiqueta}<span className="unidad-etiqueta"> ({unidad})</span></label>
      <div ref={caja} className={`medida${error ? ' con-error' : ''}`} data-unidad={unidad}>
        <input ref={entrada} id={id} inputMode={unidad === 'in' ? 'text' : 'decimal'} autoComplete="off" value={texto ?? formatear(valor, unidad)}
          aria-invalid={!!error} aria-describedby={error || ayuda ? `${id}-n` : undefined}
          onFocus={(e) => e.target.select()}
          onChange={(e) => { setTexto(e.target.value); setError(''); }}
          onBlur={() => { confirmar(); rafaga.current = null; }}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === 'Enter') { confirmar(); (e.target as HTMLInputElement).select(); }
            if (e.key === 'Escape') { setTexto(null); setError(''); }
            if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); paso((e.key === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 10 : 1)); }
          }} />
        <span className="unidad" aria-hidden="true">{unidad}</span>
        {fijo !== undefined && (fijo
          ? <button type="button" className="auto" onClick={() => { setTexto(null); setError(''); alLiberar?.(); }} title="Medida fija. Suéltala para que la app la vuelva a calcular.">Soltar</button>
          : <em title="La calcula la app. Escribe un valor para fijarla.">auto</em>)}
        <span className="pasos" title="Clic para subir o bajar. Déjalo presionado o usa la rueda del ratón. Con Mayús avanza de 10 en 10.">
          <button type="button" tabIndex={-1} aria-label={`Subir ${etiqueta}`} onPointerDown={empezar(1)} onPointerUp={parar} onPointerLeave={parar} onPointerCancel={parar} onContextMenu={(e) => e.preventDefault()}>
            <svg viewBox="0 0 10 6" width="10" height="6" aria-hidden="true"><path d="M1 5l4-4 4 4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
          <button type="button" tabIndex={-1} aria-label={`Bajar ${etiqueta}`} onPointerDown={empezar(-1)} onPointerUp={parar} onPointerLeave={parar} onPointerCancel={parar} onContextMenu={(e) => e.preventDefault()}>
            <svg viewBox="0 0 10 6" width="10" height="6" aria-hidden="true"><path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
        </span>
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
