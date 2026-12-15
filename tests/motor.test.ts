import { describe, expect, it } from 'vitest';
import { calcular } from '../src/core/calcular';
import { PLANTILLAS, crearProyecto, leerProyecto } from '../src/core/plantillas';
import { agregarPieza, cambiarPieza, moverPieza, quitarPieza, repartirCajones } from '../src/core/editar';
import { formatear, leerMedida } from '../src/core/unidades';
import { csvCortes } from '../src/core/csv';
import type { Proyecto, Reglas, TipoPieza } from '../src/core/tipos';

const buro = (reglas: Partial<Reglas> = {}): Proyecto => {
  const p = crearProyecto('buro');
  return { ...p, reglas: { ...p.reglas, ...reglas } };
};
const caja = (p: Proyecto, nombre: string) => {
  const a = calcular(p).modelo.partes.find((x) => x.nombre === nombre);
  if (!a) throw new Error(`No existe ${nombre}`);
  return a.caja;
};
const errores = (p: Proyecto) => calcular(p).avisos.filter((a) => a.nivel === 'error');
const idDe = (p: Proyecto, tipo: TipoPieza) => p.piezas.find((q) => q.tipo === tipo)!.id;

describe('buró de 500 × 600 × 400 con tablero de 16 mm', () => {
  it('descuenta espesores en el cuerpo', () => {
    const p = buro();
    // alto: 600 - 16 de cubierta; fondo: 400 - 16 de frente - 3 de respaldo
    expect(caja(p, 'Costado izquierdo')).toEqual({ x: 0, y: 0, z: 3, w: 16, h: 584, d: 381 });
    expect(caja(p, 'Cubierta')).toEqual({ x: 0, y: 584, z: 0, w: 500, h: 16, d: 400 });
    expect(caja(p, 'Base')).toEqual({ x: 16, y: 0, z: 3, w: 468, h: 16, d: 381 });
    expect(caja(p, 'Respaldo')).toEqual({ x: 0, y: 0, z: 0, w: 500, h: 584, d: 3 });
  });

  it('calcula frente, caja y corredera del cajón', () => {
    const p = buro();
    expect(caja(p, 'Frente de cajón 1')).toEqual({ x: 2, y: 402, z: 384, w: 496, h: 180, d: 16 });
    const lat = caja(p, 'Lateral izq. de cajón 1');
    expect(lat.x).toBe(29); // 16 de costado + 13 de corredera
    expect(lat.d).toBe(350); // mayor corredera que cabe en 371 libres
    expect(caja(p, 'Contrafrente de cajón 1').w).toBe(468 - 26 - 24);
    expect(caja(p, 'Fondo de cajón 1').w).toBe(442);
  });

  it('no tiene errores ni avisos', () => expect(calcular(buro()).avisos).toEqual([]));

  it('genera lista de cortes, herrajes e instructivo', () => {
    const r = calcular(buro());
    expect(r.cortes.reduce((s, c) => s + c.cantidad, 0)).toBe(r.modelo.partes.length);
    const costados = r.cortes[0];
    expect(costados).toMatchObject({ codigo: 'A', cantidad: 2, largo: 584, ancho: 381, espesor: 16 });
    expect(r.herrajes.find((h) => h.nombre.startsWith('Par de correderas'))).toMatchObject({ cantidad: 1, nombre: 'Par de correderas de 350 mm' });
    expect(r.pasos.map((s) => s.titulo)).toContain('Mete el cajón y ajusta su frente');
    const puestas = r.pasos.flatMap((s) => s.nuevas);
    expect(new Set(puestas).size).toBe(r.modelo.partes.length);
    expect(puestas.length).toBe(r.modelo.partes.length);
  });

  it('se adapta al cambiar medidas y espesor', () => {
    let p = buro();
    p = { ...p, medidas: { ...p.medidas, ancho: 600 } };
    expect(caja(p, 'Base').w).toBe(568);
    p = { ...p, piezas: p.piezas.map((q) => (q.tipo === 'costado' ? { ...q, espesor: 19 } : q)) };
    expect(caja(p, 'Base').w).toBe(562);
    expect(errores(p)).toEqual([]);
  });
});

describe('reglas de construcción', () => {
  it('cubierta entre costados', () => {
    const p = buro({ cubierta: 'entre' });
    expect(caja(p, 'Costado izquierdo').h).toBe(600);
    expect(caja(p, 'Cubierta').w).toBe(468);
    expect(errores(p)).toEqual([]);
  });

  it('respaldo en ranura entra en las cuatro orillas', () => {
    const p = buro({ respaldo: 'ranura' });
    expect(caja(p, 'Respaldo')).toMatchObject({ w: 468 + 10, h: 568 + 10, z: 10 });
    expect(errores(p)).toEqual([]);
  });

  it('unión embutida alarga la pieza que entra', () => {
    const p = { ...buro(), unionId: 'embutida' };
    expect(caja(p, 'Base').w).toBe(468 + 10);
    expect(caja(p, 'Costado izquierdo').h).toBe(584 + 5);
    expect(errores(p)).toEqual([]);
  });

  it.each([
    ['sobre', 'entre', 'interior', 'interior'], ['entre', 'debajo', 'sobrepuesto', 'ranura'],
    ['entre', 'debajo', 'interior', 'sobrepuesto'], ['sobre', 'debajo', 'interior', 'ranura'],
  ] as const)('cubierta %s, base %s, frentes %s, respaldo %s: sin choques', (cubierta, base, frentes, respaldo) => {
    for (const fondoCajon of ['sobrepuesto', 'ranura'] as const) {
      for (const unionId of ['tornillo', 'embutida']) expect(errores({ ...buro({ cubierta, base, frentes, respaldo, fondoCajon }), unionId })).toEqual([]);
    }
  });

  it('las puertas de dos hojas respetan la separación', () => {
    const p = crearProyecto('cocina');
    const a = caja(p, 'Puerta 1 izquierda');
    const b = caja(p, 'Puerta 1 derecha');
    expect(b.x - (a.x + a.w)).toBeCloseTo(3);
    expect(a.x).toBe(2);
    expect(b.x + b.w).toBeCloseTo(798);
  });

  it('el tipo de unión cambia los herrajes', () => {
    const nombres = (unionId: string) => calcular({ ...buro(), unionId }).herrajes.map((h) => h.nombre).join();
    expect(nombres('minifix')).toContain('Minifix');
    expect(nombres('tarugo')).toContain('Tarugo');
    expect(nombres('tarugo')).not.toContain('Minifix');
  });
});

describe('plantillas', () => {
  it.each(PLANTILLAS.filter((x) => x.id !== 'vacio').map((x) => x.id))('%s no tiene errores', (id) => {
    expect(errores(crearProyecto(id))).toEqual([]);
  });
  it('un proyecto vacío no falla', () => {
    const r = calcular(crearProyecto('vacio'));
    expect(r.cortes).toEqual([]);
    expect(r.avisos[0].codigo).toBe('vacio');
  });
});

describe('edición', () => {
  it('arma el buró desde cero soltando piezas', () => {
    let p: Proyecto = { ...crearProyecto('vacio'), medidas: { ancho: 500, alto: 600, profundidad: 400 } };
    const soltar = (t: TipoPieza, u: number, v: number) => { p = agregarPieza(p, t, u, v).proyecto; };
    soltar('costado', 0.1, 0.5); soltar('costado', 0.2, 0.5); soltar('cubierta', 0.5, 0.9);
    soltar('base', 0.5, 0.1); soltar('respaldo', 0.5, 0.5); soltar('cajon', 0.5, 0.8);
    expect(p.piezas.filter((q) => q.tipo === 'costado').map((q) => q.nombre)).toEqual(['Costado izquierdo', 'Costado derecho']);
    expect(errores(p)).toEqual([]);
    expect(calcular(p).modelo.partes).toHaveLength(11);
  });

  it('una repisa ocupa solo el hueco donde se suelta', () => {
    let p = agregarPieza(quitarPieza(buro(), idDe(buro(), 'cajon')), 'division', 0.5, 0.5).proyecto;
    p = quitarPieza(p, idDe(p, 'cajon') ?? '');
    const r = agregarPieza(p, 'repisa', 0.8, 0.5);
    const c = calcular(r.proyecto).modelo.partes.find((a) => a.piezaId === r.piezaId)!.caja;
    const div = caja(r.proyecto, 'División 1');
    expect(c.x).toBeCloseTo(div.x + div.w + 1);
    expect(c.x + c.w).toBeCloseTo(483);
  });

  it('reparte cajones por igual', () => {
    let p = buro();
    p = agregarPieza(p, 'cajon', 0.5, 0.5).proyecto;
    p = repartirCajones(agregarPieza(p, 'cajon', 0.5, 0.2).proyecto);
    const f = calcular(p).modelo.partes.filter((a) => a.rol === 'cajon-frente');
    expect(new Set(f.map((a) => a.caja.h)).size).toBe(1);
    expect(errores(p)).toEqual([]);
  });

  it('mover respeta la cuadrícula', () => {
    const r = agregarPieza(buro(), 'repisa', 0.5, 0.3);
    const p = moverPieza(r.proyecto, r.piezaId!, 0.5, 0.2517);
    expect(p.piezas.at(-1)!.ancla.v * 600).toBeCloseTo(150);
  });
});

describe('validación', () => {
  it('detecta choques', () => {
    const r = agregarPieza(buro(), 'repisa', 0.5, 0.82);
    expect(errores(r.proyecto).map((e) => e.codigo)).toContain('choque');
  });
  it('detecta medidas imposibles sin tronar', () => {
    const p = { ...buro(), medidas: { ancho: 25, alto: 600, profundidad: 400 } };
    expect(errores(p).map((e) => e.codigo)).toContain('imposible');
  });
  it('avisa si no cabe la corredera', () => {
    const p = { ...buro(), medidas: { ancho: 500, alto: 600, profundidad: 200 } };
    expect(errores(p).map((e) => e.codigo)).toContain('corredera');
  });
  it('detecta piezas fuera de medida', () => {
    const p = cambiarPieza(buro(), idDe(buro(), 'base'), (q) => q);
    const q = cambiarPieza(p, idDe(p, 'costado'), (c) => ({ ...c, fijo: { h: 700 } }));
    expect(errores(q).map((e) => e.codigo)).toContain('fuera');
  });
  it('avisa si una pieza no cabe en la hoja', () => {
    const p = { ...buro(), medidas: { ancho: 2600, alto: 600, profundidad: 400 } };
    expect(errores(p).map((e) => e.codigo)).toContain('hoja');
  });
});

describe('despiece', () => {
  it.each(PLANTILLAS.map((x) => x.id))('%s: todo cabe, nada se encima y respeta el kerf', (id) => {
    const p = crearProyecto(id);
    const r = calcular(p);
    const { kerf, refilado } = p.reglas;
    for (const g of r.despiece) {
      const esperadas = r.cortes.filter((c) => c.materialId === g.materialId && c.espesor === g.espesor).reduce((s, c) => s + c.cantidad, 0);
      expect(g.hojas.reduce((s, h) => s + h.colocadas.length, 0)).toBe(esperadas);
      for (const { colocadas: cs } of g.hojas) {
        cs.forEach((a, i) => {
          expect(a.x).toBeGreaterThanOrEqual(refilado);
          expect(a.y).toBeGreaterThanOrEqual(refilado);
          expect(a.x + a.largo).toBeLessThanOrEqual(g.largo - refilado + 1e-6);
          expect(a.y + a.ancho).toBeLessThanOrEqual(g.ancho - refilado + 1e-6);
          if (p.materiales.find((m) => m.id === g.materialId)!.veta) expect(a.girada).toBe(false);
          for (const b of cs.slice(i + 1)) {
            const dx = Math.max(a.x, b.x) - Math.min(a.x + a.largo, b.x + b.largo);
            const dy = Math.max(a.y, b.y) - Math.min(a.y + a.ancho, b.y + b.ancho);
            expect(Math.max(dx, dy)).toBeGreaterThanOrEqual(kerf - 1e-6);
          }
        });
      }
    }
  });
});

describe('unidades y archivos', () => {
  it('lee y escribe medidas', () => {
    expect(leerMedida('45,5', 'cm')).toBe(455);
    expect(leerMedida('1 1/2', 'in')).toBeCloseTo(38.1);
    expect(leerMedida('3/4', 'in')).toBeCloseTo(19.05);
    expect(leerMedida('50 cm', 'mm')).toBe(500);
    expect(leerMedida('20"', 'mm')).toBe(508);
    expect(leerMedida('hola', 'mm')).toBeNull();
    expect(formatear(19.05, 'in')).toBe('3/4');
    expect(formatear(508, 'in')).toBe('20');
  });
  it('CSV protege comas y fórmulas', () => {
    const p = cambiarPieza(buro(), idDe(buro(), 'base'), (q) => q);
    const q = cambiarPieza(p, idDe(p, 'base'), (b) => ({ ...b, nombre: '=1+1, "x"' }));
    expect(csvCortes(calcular(q))).toContain(`"'=1+1, ""x"""`);
  });
  it('guardar y abrir conserva el proyecto; rechaza archivos ajenos', () => {
    const p = buro();
    expect(leerProyecto(JSON.parse(JSON.stringify(p)))).toEqual(p);
    expect(() => leerProyecto({ hola: 1 })).toThrow(/no es un proyecto/);
  });
});
