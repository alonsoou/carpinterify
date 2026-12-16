import { describe, expect, it } from 'vitest';
import { calcular } from '../src/core/calcular';
import { crearProyecto, leerProyecto } from '../src/core/plantillas';
import { CATALOGO, CATEGORIAS, SIN_JALADERA, categoriaDe, ubicarJaladeras } from '../src/core/accesorios';
import type { Proyecto } from '../src/core/tipos';
import { ACABADOS } from '../src/core/accesorios';
import { generarHojas } from '../src/planos/paginas';

const nombres = (p: Proyecto) => calcular(p).herrajes.map((h) => h.nombre);

describe('accesorios', () => {
  it('el catálogo no repite ids ni nombres y cubre todas las categorías', () => {
    expect(new Set(CATALOGO.map((x) => x.id)).size).toBe(CATALOGO.length);
    expect(new Set(CATALOGO.map((x) => x.nombre)).size).toBe(CATALOGO.length);
    for (const k of CATEGORIAS) expect(CATALOGO.some((x) => x.categoria === k.id), k.id).toBe(true);
    for (const x of CATALOGO) expect(categoriaDe(x.nombre)).toBe(x.categoria);
  });

  it('cuenta la bisagra y la jaladera elegidas para el mueble', () => {
    const p = crearProyecto('cocina');
    const base = calcular(p).herrajes;
    expect(base.find((h) => h.nombre.startsWith('Jaladera de barra, 128'))?.cantidad).toBe(2);
    expect(base.find((h) => h.nombre.startsWith('Bisagra de cazoleta 35 mm, recta'))?.cantidad).toBeGreaterThanOrEqual(4);
    const otra = { ...p, herrajesMueble: { bisagra: 'bis-codo-suave', jaladera: 'jal-perilla' } };
    const hs = nombres(otra);
    expect(hs).toContain('Bisagra de cazoleta 35 mm, codo con cierre suave');
    expect(hs).toContain('Perilla o botón de 30 mm');
    expect(hs.some((n) => n.startsWith('Jaladera de barra'))).toBe(false);
  });

  it('una pieza puede llevar otra jaladera o ninguna', () => {
    const p = crearProyecto('cajonera');
    const [c1, c2] = p.piezas.filter((q) => q.tipo === 'cajon');
    const q = { ...p, piezas: p.piezas.map((x) => (x.id === c1.id ? { ...x, jaladera: SIN_JALADERA } : x.id === c2.id ? { ...x, jaladera: 'jal-concha' } : x)) };
    const hs = calcular(q).herrajes;
    expect(hs.find((h) => h.nombre === 'Jaladera de concha, 96 mm')?.cantidad).toBe(1);
    expect(hs.find((h) => h.nombre.startsWith('Jaladera de barra, 128'))?.cantidad).toBe(2);
    expect(ubicarJaladeras(calcular(q).modelo.partes, q)).toHaveLength(3);
    const sin = { ...p, herrajesMueble: { jaladera: SIN_JALADERA } };
    expect(nombres(sin).some((n) => /jaladera/i.test(n))).toBe(false);
    expect(ubicarJaladeras(calcular(sin).modelo.partes, sin)).toHaveLength(0);
  });

  it('suma los accesorios agregados a mano y los ordena por tipo', () => {
    const p: Proyecto = { ...crearProyecto('mesa'), accesorios: [
      { id: 'a', catalogoId: 'tue-hex-14', nombre: 'Tuerca hexagonal 1/4"', categoria: 'tuercas', cantidad: 8, unidad: 'pza', uso: 'patas' },
      { id: 'b', catalogoId: 'ron-plana-14', nombre: 'Rondana plana 1/4"', categoria: 'rondanas', cantidad: 8, unidad: 'pza', uso: '' },
      { id: 'c', catalogoId: 'tor-maquina-14', nombre: 'Tornillo de máquina 1/4" × 2"', categoria: 'tornillos', cantidad: 8, unidad: 'pza', uso: 'patas' },
    ] };
    const hs = calcular(p).herrajes;
    const tuerca = hs.find((h) => h.nombre === 'Tuerca hexagonal 1/4"')!;
    expect(tuerca).toMatchObject({ cantidad: 8, manual: true, uso: 'patas' });
    expect(hs.find((h) => h.nombre === 'Rondana plana 1/4"')?.uso).toBe('agregado por ti');
    const orden = hs.map((h) => CATEGORIAS.findIndex((k) => k.id === categoriaDe(h.nombre)));
    expect(orden).toEqual([...orden].sort((x, y) => x - y));
    // Sobrevive a guardar y abrir el archivo.
    const leido = leerProyecto(JSON.parse(JSON.stringify(p)));
    expect(leido.accesorios).toHaveLength(3);
    expect(leerProyecto({ ...JSON.parse(JSON.stringify(p)), accesorios: [{ nombre: '', cantidad: 1 }, { nombre: 'X', cantidad: -2 }] }).accesorios).toHaveLength(0);
  });

  it('las jaladeras quedan sobre su frente, del lado que abre', () => {
    for (const id of ['buro', 'cocina', 'closet', 'cajonera', 'escritorio']) {
      const p = crearProyecto(id);
      const { partes } = calcular(p).modelo;
      for (const j of ubicarJaladeras(partes, p)) {
        const f = partes.find((a) => a.id === j.parteId)!.caja;
        expect(j.caja.x, id).toBeGreaterThanOrEqual(f.x);
        expect(j.caja.x + j.caja.w, id).toBeLessThanOrEqual(f.x + f.w);
        expect(j.caja.y, id).toBeGreaterThanOrEqual(f.y);
        expect(j.caja.y + j.caja.h, id).toBeLessThanOrEqual(f.y + f.h);
        expect(j.caja.z, id).toBeCloseTo(f.z + f.d, 5);
      }
    }
    // Dos hojas: cada jaladera va junto al centro, donde se encuentran las puertas.
    const p = crearProyecto('cocina');
    const js = ubicarJaladeras(calcular(p).modelo.partes, p);
    expect(js).toHaveLength(2);
    for (const j of js) expect(Math.abs(j.caja.x + j.caja.w / 2 - p.medidas.ancho / 2)).toBeLessThan(80);
  });

  it('las jaladeras salen en los planos y la ficha técnica con su color', () => {
    for (const acabado of ['plateado', 'dorado', 'negro'] as const) {
      const p = { ...crearProyecto('cocina'), herrajesMueble: { acabado } };
      const hojas = generarHojas(calcular(p));
      const color = ACABADOS[acabado].oscuro;
      const conMetal = (i: number) => hojas[i].prims.some((q) => q.t !== 'texto' && q.t !== 'imagen' && q.trazo === color);
      expect(hojas[0].seccion).toBe('Ficha técnica');
      expect(conMetal(0), `${acabado} en la ficha técnica`).toBe(true);
      expect(conMetal(hojas.findIndex((h) => h.seccion === 'Vistas')), `${acabado} en las vistas`).toBe(true);
    }
    const sin = { ...crearProyecto('cocina'), herrajesMueble: { jaladera: SIN_JALADERA } };
    expect(generarHojas(calcular(sin))[0].prims.some((q) => q.t !== 'texto' && q.t !== 'imagen' && q.trazo === ACABADOS.plateado.oscuro)).toBe(false);
  });
});
