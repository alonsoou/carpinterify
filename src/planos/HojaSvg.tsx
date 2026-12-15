import { memo } from 'react';
import type { Prim } from './dibujo';

const trazo = (q: Exclude<Prim, { t: 'texto' | 'imagen' }>) => ({
  stroke: q.trazo && (q.grosor ?? 0.2) > 0 ? q.trazo : 'none',
  strokeWidth: q.grosor ?? 0.2,
  strokeDasharray: q.guion ? '1.2 0.8' : undefined,
  strokeLinejoin: 'round' as const,
});

export const Prims = memo(function Prims({ prims }: { prims: Prim[] }) {
  return (
    <>
      {prims.map((q, i) => {
        switch (q.t) {
          case 'linea': return <line key={i} x1={q.x1} y1={q.y1} x2={q.x2} y2={q.y2} {...trazo(q)} />;
          case 'circulo': return <circle key={i} cx={q.x} cy={q.y} r={q.r} fill={q.relleno ?? 'none'} {...trazo(q)} />;
          case 'imagen': return <image key={i} x={q.x} y={q.y} width={q.w} height={q.h} href={q.src} preserveAspectRatio="xMidYMid meet" />;
          case 'poli': return <polygon key={i} points={q.pts.map((p) => p.join(',')).join(' ')} fill={q.relleno ?? 'none'} {...trazo(q)} />;
          default: return (
            <text key={i} x={q.x} y={q.y} fontSize={q.tam} textAnchor={q.ancla ?? 'start'} fontWeight={q.negrita ? 700 : 400} fill={q.color ?? '#1b2a30'}
              transform={q.rot ? `rotate(${q.rot} ${q.x} ${q.y})` : undefined}>{q.s}</text>
          );
        }
      })}
    </>
  );
});

export function Lamina({ prims, w, h, etiqueta }: { prims: Prim[]; w: number; h: number; etiqueta: string }) {
  return (
    <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label={etiqueta} fontFamily="Helvetica, Arial, sans-serif">
      <Prims prims={prims} />
    </svg>
  );
}
