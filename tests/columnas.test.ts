import { describe, expect, it } from 'vitest';
import { calcular } from '../src/core/calcular';
import { crearProyecto, leerProyecto } from '../src/core/plantillas';
import { ARMADOS_RAPIDOS, aplicarArmado, leerArmado, medirArmado, type Armado } from '../src/core/columnas';

const errores = (p: ReturnType<typeof crearProyecto>) => calcular(p).avisos.filter((a) => a.nivel === 'error');

describe('armado por columnas', () => {
  it('cajonera doble: dos cajones a la izquierda y uno alto a la derecha', () => {
    const p = crearProyecto('cajonera-doble');
    const r = calcular(p);
    expect(errores(p)).toEqual([]);
    const div = r.modelo.partes.filter((a) => a.rol === 'division');
    expect(div).toHaveLength(1);
    const frentes = r.modelo.partes.filter((a) => a.rol === 'cajon-frente');
    expect(frentes).toHaveLength(3);
    const izq = frentes.filter((a) => a.caja.x + a.caja.w / 2 < div[0].caja.x);
    const der = frentes.filter((a) => a.caja.x > div[0].caja.x);
    expect(izq).toHaveLength(2);
    expect(der).toHaveLength(1);
    // El cajón de la derecha mide lo que los dos de la izquierda más la separación entre frentes.
    expect(der[0].caja.h).toBeCloseTo(izq[0].caja.h + izq[1].caja.h + p.reglas.holguraEntreFrentes, 0);
  });

  it('todos los armados rápidos quedan sin errores en varios tamaños', () => {
    for (const { nombre, armado } of ARMADOS_RAPIDOS) {
      for (const medidas of [{ ancho: 800, alto: 900, profundidad: 450 }, { ancho: 1400, alto: 800, profundidad: 500 }]) {
        const p = aplicarArmado({ ...crearProyecto('cajonera'), medidas }, armado);
        expect(errores(p), `${nombre} ${medidas.ancho}`).toEqual([]);
      }
    }
  });

  it('respeta anchos y altos fijos y pone repisa fija entre filas distintas', () => {
    const armado: Armado = { columnas: [{ ancho: 300, filas: [{ tipo: 'cajon', alto: 150 }, { tipo: 'puerta' }] }, { filas: [{ tipo: 'abierto', repisas: 2 }] }] };
    const base = crearProyecto('cajonera');
    const p = aplicarArmado(base, armado);
    expect(errores(p)).toEqual([]);
    const { partes } = calcular(p).modelo;
    const costado = partes.find((a) => a.rol === 'costado' && a.caja.x < 10)!.caja;
    const div = partes.find((a) => a.rol === 'division')!.caja;
    expect(div.x - (costado.x + costado.w)).toBeCloseTo(300, 0);
    const fijas = partes.filter((a) => a.rol === 'repisa' && !a.movil);
    const moviles = partes.filter((a) => a.rol === 'repisa' && a.movil);
    expect(fijas).toHaveLength(1);
    expect(moviles).toHaveLength(2);
    expect(fijas[0].caja.x + fijas[0].caja.w).toBeLessThanOrEqual(div.x + 0.01);
    expect(partes.filter((a) => a.rol === 'puerta')).toHaveLength(1);
    expect(p.armado).toEqual(armado);
    // Las demás piezas del marco se quedan.
    for (const t of ['costado', 'cubierta', 'base', 'zoclo', 'respaldo']) expect(p.piezas.some((q) => q.tipo === t), t).toBe(true);
    const m = medirArmado(base, armado);
    expect(m.anchos[0]).toBe(300);
    expect(m.altos[0][0]).toBe(150);
  });

  it('avisa si una columna no cabe y descarta armados dañados al abrir', () => {
    const p = crearProyecto('cajonera');
    expect(medirArmado(p, { columnas: [{ ancho: 760, filas: [{ tipo: 'cajon' }] }, { filas: [{ tipo: 'cajon' }] }] }).avisos.length).toBeGreaterThan(0);
    expect(leerArmado({ columnas: [{ filas: [{ tipo: 'mesa' }] }] })).toBeUndefined();
    expect(leerArmado({ columnas: [] })).toBeUndefined();
    const doble = crearProyecto('cajonera-doble');
    expect(leerProyecto(JSON.parse(JSON.stringify(doble))).armado).toEqual(doble.armado);
  });
});
