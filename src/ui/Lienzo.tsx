import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type Ref } from 'react';
import type { Parte, Proyecto } from '../core/tipos';
import { MOVIBLES } from '../core/editar';
import { formatear } from '../core/unidades';
import { proyectar, tamVista, tono, type Vista } from '../planos/vistas';
import { acabadoDe, ubicarJaladeras } from '../core/accesorios';
import { CampoMedida } from './comunes';

const CINTA = 26;

export interface ControlLienzo { aFraccion: (clientX: number, clientY: number) => { u: number; v: number } | null }

interface Props {
  proyecto: Proyecto;
  partes: Parte[];
  vista: Vista;
  seleccion: string | null;
  conError: Set<string>;
  verDentro: boolean;
  /** partes de la pieza que se está arrastrando desde la biblioteca */
  previa: Parte[];
  control: Ref<ControlLienzo>;
  alSeleccionar: (piezaId: string | null) => void;
  alMover: (piezaId: string, u: number, v: number, grupo: string) => void;
  alMedir: (k: keyof Proyecto['medidas'], mm: number, grupo?: string) => void;
}

type Gesto = { tipo: 'pan'; x: number; y: number; ox: number; oy: number; movido: boolean }
  | { tipo: 'pieza'; id: string; x: number; y: number; du: number; dv: number; movido: boolean; grupo: string };

export function Lienzo({ proyecto: p, partes, vista, seleccion, conError, verDentro, previa, control, alSeleccionar, alMover, alMedir }: Props) {
  const caja = useRef<HTMLDivElement>(null);
  const [area, setArea] = useState({ w: 0, h: 0 });
  const [cam, setCam] = useState({ k: 1, x: 0, y: 0 });
  const gesto = useRef<Gesto | null>(null);
  const tocada = useRef(false);
  const t = tamVista(p.medidas, vista);

  useLayoutEffect(() => {
    const el = caja.current!;
    const medir = () => setArea({ w: el.clientWidth, h: el.clientHeight });
    medir();
    const o = new ResizeObserver(medir);
    o.observe(el);
    return () => o.disconnect();
  }, []);

  const ajustar = useCallback(() => {
    if (!area.w) return;
    const k = Math.max(0.02, Math.min((area.w - CINTA - 150) / t.w, (area.h - CINTA - 110) / t.h));
    setCam({ k, x: CINTA + 85 + (area.w - CINTA - 110 - t.w * k) / 2, y: CINTA + 24 + (area.h - CINTA - 90 - t.h * k) / 2 });
    tocada.current = false;
  }, [area.w, area.h, t.w, t.h]);
  // Se reajusta solo mientras el usuario no haya movido la vista a mano.
  useEffect(() => { tocada.current = false; }, [vista]);
  useEffect(() => { if (!tocada.current) ajustar(); }, [ajustar, vista]);

  const acercar = useCallback((f: number, cx = area.w / 2, cy = area.h / 2) => {
    tocada.current = true;
    setCam((c) => { const k = Math.min(8, Math.max(0.02, c.k * f)); return { k, x: cx - ((cx - c.x) * k) / c.k, y: cy - ((cy - c.y) * k) / c.k }; });
  }, [area]);
  useEffect(() => {
    const el = caja.current!;
    const f = (e: WheelEvent) => { e.preventDefault(); const r = el.getBoundingClientRect(); acercar(Math.exp(-e.deltaY * 0.0012), e.clientX - r.left, e.clientY - r.top); };
    el.addEventListener('wheel', f, { passive: false });
    return () => el.removeEventListener('wheel', f);
  }, [acercar]);

  const aFraccion = useCallback((clientX: number, clientY: number) => {
    const r = caja.current!.getBoundingClientRect();
    if (clientX < r.left || clientX > r.right || clientY < r.top || clientY > r.bottom) return null;
    const x = (clientX - r.left - cam.x) / cam.k;
    const v = 1 - (clientY - r.top - cam.y) / cam.k / t.h;
    const lim = (n: number) => Math.max(0.001, Math.min(0.999, n));
    return { u: vista === 'lado' ? 0.5 : lim(x / t.w), v: vista === 'arriba' ? 0.5 : lim(v) };
  }, [cam, t.w, t.h, vista]);
  useImperativeHandle(control, () => ({ aFraccion }), [aFraccion]);

  const dibujos = useMemo(() => partes.filter((a) => a.caja.w > 0 && a.caja.h > 0 && a.caja.d > 0)
    .map((a) => ({ a, r: proyectar(a.caja, p.medidas, vista) })).sort((a, b) => a.r.prof - b.r.prof), [partes, p.medidas, vista]);

  const jaladeras = useMemo(() => ubicarJaladeras(partes, p).map((j) => ({ j, r: proyectar(j.caja, p.medidas, vista) })), [partes, p, vista]);
  const px = (x: number) => cam.x + x * cam.k;
  const py = (y: number) => cam.y + y * cam.k;

  const bajar = (e: React.PointerEvent, piezaId?: string) => {
    if (e.button > 1) return;
    e.stopPropagation();
    caja.current!.setPointerCapture(e.pointerId);
    const q = piezaId && e.button === 0 ? p.piezas.find((z) => z.id === piezaId) : undefined;
    if (q) alSeleccionar(q.id);
    const f = aFraccion(e.clientX, e.clientY);
    if (q && f && vista !== 'arriba' && MOVIBLES.includes(q.tipo)) {
      // Se arrastra desde donde está la pieza, no desde su ancla.
      const a = partes.filter((z) => z.piezaId === q.id)[0];
      const cu = (a.caja.x + a.caja.w / 2) / p.medidas.ancho;
      const cv = (a.caja.y + a.caja.h / 2) / p.medidas.alto;
      gesto.current = { tipo: 'pieza', id: q.id, x: e.clientX, y: e.clientY, du: vista === 'lado' ? 0 : cu - f.u, dv: cv - f.v, movido: false, grupo: `mover-${q.id}-${e.timeStamp}` };
    } else gesto.current = { tipo: 'pan', x: e.clientX, y: e.clientY, ox: cam.x, oy: cam.y, movido: !!q };
  };
  const mover = (e: React.PointerEvent) => {
    const g = gesto.current;
    if (!g) return;
    const dx = e.clientX - g.x;
    const dy = e.clientY - g.y;
    if (g.tipo === 'pan') {
      if (Math.hypot(dx, dy) < 4 && !tocada.current) return;
      if (Math.hypot(dx, dy) >= 4) g.movido = true;
      tocada.current = true;
      setCam((c) => ({ ...c, x: g.ox + dx, y: g.oy + dy }));
      return;
    }
    if (!g.movido && Math.hypot(dx, dy) < 5) return;
    g.movido = true;
    const f = aFraccion(e.clientX, e.clientY);
    if (f) alMover(g.id, vista === 'lado' ? p.piezas.find((z) => z.id === g.id)!.ancla.u : f.u + g.du, f.v + g.dv, g.grupo);
  };
  const soltar = () => {
    const g = gesto.current;
    if (g?.tipo === 'pan' && !g.movido) alSeleccionar(null);
    gesto.current = null;
  };

  // Cuadrícula: se espacia sola si queda muy cerrada
  const base = p.cuadricula > 0 ? p.cuadricula : 10;
  let paso = base;
  while (paso * cam.k < 9) paso *= paso === base ? 5 : 2;
  const sel = dibujos.filter((d) => d.a.piezaId === seleccion);
  const principal = sel.find((d) => d.a.rol === 'cajon-frente') ?? sel[0];
  const kH = vista === 'lado' ? 'profundidad' : 'ancho';
  const kV = vista === 'arriba' ? 'profundidad' : 'alto';

  const pieza = ({ a, r }: (typeof dibujos)[number], oculta = false) => {
    const frente = a.grupo !== 'estructura';
    const mat = p.materiales.find((m) => m.id === a.materialId)?.color ?? '#cccccc';
    const elegida = a.piezaId === seleccion;
    const malo = conError.has(a.id);
    const clase = `pieza${elegida ? ' elegida' : ''}${malo ? ' mala' : ''}${MOVIBLES.includes(p.piezas.find((q) => q.id === a.piezaId)?.tipo ?? 'base') && vista !== 'arriba' ? ' movible' : ''}`;
    if (oculta) return <rect key={`o${a.id}`} x={px(r.x)} y={py(r.y)} width={r.w * cam.k} height={r.h * cam.k} className="oculta" />;
    return (
      <rect key={a.id} x={px(r.x)} y={py(r.y)} width={r.w * cam.k} height={r.h * cam.k} className={clase} fill={tono(mat, 1.15)}
        opacity={verDentro && frente && (a.rol === 'cajon-frente' || a.rol === 'puerta') ? 0.22 : 1}
        onPointerDown={(e) => bajar(e, a.piezaId)}><title>{a.nombre}</title></rect>
    );
  };
  // Orillas de lo que queda detrás de puertas y cajones
  const tapadas = dibujos.filter(({ a, r }, i) => a.grupo === 'estructura' && a.rol !== 'respaldo' && dibujos.slice(i + 1).some(({ a: b, r: s }) => b.grupo !== 'estructura' && s.x <= r.x + 20 && s.y <= r.y + 1 && s.x + s.w >= r.x + r.w - 20 && s.y + s.h >= r.y + r.h - 1));

  return (
    <div className="lienzo" ref={caja} onPointerDown={(e) => bajar(e)} onPointerMove={mover} onPointerUp={soltar} onPointerCancel={() => { gesto.current = null; }}>
      <svg width={area.w} height={area.h} role="application" aria-label={`Área de diseño, vista de ${vista}. También puedes elegir piezas en la lista de la izquierda.`}>
        <defs>
          <pattern id="cuadricula" width={paso * cam.k} height={paso * cam.k} patternUnits="userSpaceOnUse" x={cam.x} y={py(t.h)}>
            <path d={`M${paso * cam.k} 0H0V${paso * cam.k}`} className="linea-cuadro" />
          </pattern>
          <pattern id="cuadricula10" width={paso * 10 * cam.k} height={paso * 10 * cam.k} patternUnits="userSpaceOnUse" x={cam.x} y={py(t.h)}>
            <path d={`M${paso * 10 * cam.k} 0H0V${paso * 10 * cam.k}`} className="linea-cuadro mayor" />
          </pattern>
          <linearGradient id="metal-h" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={acabadoDe(p).claro} /><stop offset=".55" stopColor={acabadoDe(p).medio} /><stop offset="1" stopColor={acabadoDe(p).oscuro} /></linearGradient>
          <linearGradient id="metal-v" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor={acabadoDe(p).claro} /><stop offset=".55" stopColor={acabadoDe(p).medio} /><stop offset="1" stopColor={acabadoDe(p).oscuro} /></linearGradient>
        </defs>
        <rect width={area.w} height={area.h} fill="url(#cuadricula)" />
        <rect width={area.w} height={area.h} fill="url(#cuadricula10)" />
        <rect x={px(0)} y={py(0)} width={t.w * cam.k} height={t.h * cam.k} className="limite" />
        {vista !== 'arriba' && <line x1={CINTA} x2={area.w} y1={py(t.h)} y2={py(t.h)} className="piso" />}
        {dibujos.map((d) => pieza(d))}
        {tapadas.map((d) => pieza(d, true))}
        {!verDentro && jaladeras.map(({ j, r }) => {
          const borde = { stroke: acabadoDe(p).oscuro, fill: `url(#metal-${r.h > r.w ? 'v' : 'h'})` };
          return j.forma === 'perilla' && vista === 'frente'
            ? <circle key={`j${j.parteId}`} cx={px(r.x + r.w / 2)} cy={py(r.y + r.h / 2)} r={(r.w / 2) * cam.k} className="jaladera" style={borde} />
            : <rect key={`j${j.parteId}`} x={px(r.x)} y={py(r.y)} width={r.w * cam.k} height={r.h * cam.k} rx={Math.min(r.w, r.h) * cam.k * 0.4} className="jaladera" style={borde} />;
        })}
        {previa.map((a) => { const r = proyectar(a.caja, p.medidas, vista); return <rect key={a.id} x={px(r.x)} y={py(r.y)} width={Math.max(0, r.w * cam.k)} height={Math.max(0, r.h * cam.k)} className="previa" />; })}
        {principal && (
          <g className="marca-seleccion" pointerEvents="none">
            {sel.filter((d) => d === principal || d.a.rol === principal.a.rol).map(({ a, r }) => <rect key={a.id} x={px(r.x)} y={py(r.y)} width={r.w * cam.k} height={r.h * cam.k} />)}
            <Etiqueta x={px(principal.r.x + principal.r.w / 2)} y={py(principal.r.y + principal.r.h / 2)} s={`${formatear(principal.r.w, p.unidad)} × ${formatear(principal.r.h, p.unidad)}`} />
          </g>
        )}
        {!p.piezas.length && !previa.length && <text x={px(t.w / 2)} y={py(t.h / 2)} className="invitacion">Arrastra aquí un costado para empezar</text>}
        <Flexometro p={p} largo={area.w} k={cam.k} cero={cam.x} />
        <Flexometro p={p} largo={area.h} k={cam.k} cero={py(t.h)} vertical />
        <rect width={CINTA} height={CINTA} className="esquina" />
      </svg>
      <div className="cota-general horizontal" style={{ left: Math.max(CINTA + 70, Math.min(area.w - 80, px(t.w / 2))), top: Math.min(area.h - 46, py(t.h) + 16) }} onPointerDown={(e) => e.stopPropagation()}>
        <CampoMedida compacto etiqueta={kH === 'ancho' ? 'Ancho total' : 'Profundidad total'} valor={p.medidas[kH]} unidad={p.unidad} min={50} max={6000} alCambiar={(v, g) => alMedir(kH, v, g)} />
      </div>
      <div className="cota-general vertical" style={{ left: Math.max(CINTA + 4, px(0) - 126), top: Math.max(CINTA + 4, Math.min(area.h - 90, py(t.h / 2) - 20)) }} onPointerDown={(e) => e.stopPropagation()}>
        <CampoMedida compacto etiqueta={kV === 'alto' ? 'Alto total' : 'Profundidad total'} valor={p.medidas[kV]} unidad={p.unidad} min={50} max={6000} alCambiar={(v, g) => alMedir(kV, v, g)} />
      </div>
      <div className="zoom" onPointerDown={(e) => e.stopPropagation()}>
        <button type="button" onClick={() => acercar(1.25)} aria-label="Acercar">+</button>
        <button type="button" onClick={() => acercar(0.8)} aria-label="Alejar">−</button>
        <button type="button" onClick={ajustar}>Ajustar</button>
      </div>
    </div>
  );
}

function Etiqueta({ x, y, s }: { x: number; y: number; s: string }) {
  const w = s.length * 7.4 + 14;
  return <g className="etiqueta"><rect x={x - w / 2} y={y - 12} width={w} height={24} rx={4} /><text x={x} y={y + 5}>{s}</text></g>;
}

/** Regla en forma de flexómetro. La vertical cuenta desde el piso. */
function Flexometro({ p, largo, k, cero, vertical }: { p: Proyecto; largo: number; k: number; cero: number; vertical?: boolean }) {
  const u = p.unidad === 'in' ? 25.4 : 1;
  const pasos = p.unidad === 'in' ? [1, 2, 4, 6, 12, 24, 48] : [10, 20, 50, 100, 200, 500, 1000];
  const mayor = (pasos.find((m) => m * u * k >= 48) ?? pasos.at(-1)!) * u;
  const partes = p.unidad === 'in' ? 4 : 10;
  const s = vertical ? -1 : 1;
  const desde = Math.floor(((s > 0 ? CINTA : largo) - cero) / (s * mayor * k)) - 1;
  const hasta = Math.ceil(((s > 0 ? largo : CINTA) - cero) / (s * mayor * k)) + 1;
  const marcas = [];
  for (let i = desde * partes; i <= hasta * partes; i++) {
    const pos = cero + (s * i * mayor * k) / partes;
    if (pos < CINTA || pos > largo) continue;
    const grande = i % partes === 0;
    const medio = i % (partes / 2) === 0;
    const l = grande ? CINTA : medio ? 10 : 6;
    marcas.push(vertical
      ? <line key={i} x1={CINTA - l} x2={CINTA} y1={pos} y2={pos} className={grande ? 'grande' : undefined} />
      : <line key={i} y1={CINTA - l} y2={CINTA} x1={pos} x2={pos} className={grande ? 'grande' : undefined} />);
    if (grande) {
      const n = formatear((i / partes) * mayor, p.unidad);
      marcas.push(vertical
        ? <text key={`t${i}`} transform={`translate(11 ${pos - 4}) rotate(-90)`}>{n}</text>
        : <text key={`t${i}`} x={pos + 4} y={12}>{n}</text>);
    }
  }
  return (
    <g className="flexometro" pointerEvents="none" aria-hidden="true">
      <rect x={0} y={0} width={vertical ? CINTA : largo} height={vertical ? largo : CINTA} />
      {marcas}
    </g>
  );
}
