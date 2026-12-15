/** Detecta qué piezas se tocan, con qué unión se fijan y dónde va cada punto. */
import type { Contacto, Eje, Parte, Proyecto, Punto3 } from './tipos';
import { EJES, caraVecina, centro, extender, max, repartir, tam, traslape } from './geometria';

const TOCA = 0.06;

function participa(p: Parte): boolean {
  if (p.movil) return false;
  return p.grupo === 'estructura' ? p.rol !== 'respaldo' : p.grupo === 'cajon' && p.rol !== 'cajon-frente' && p.rol !== 'cajon-fondo';
}

export function detectarContactos(partes: Parte[], proyecto: Proyecto): Contacto[] {
  const lista = partes.filter(participa);
  const contactos: Contacto[] = [];
  const { margenUnion, separacionUnion } = proyecto.reglas;
  for (let i = 0; i < lista.length; i++) {
    for (let j = i + 1; j < lista.length; j++) {
      const p = lista[i];
      const q = lista[j];
      if (p.grupo !== q.grupo || (p.grupo === 'cajon' && p.piezaId !== q.piezaId)) continue;
      for (const eje of EJES) {
        if (Math.abs(max(p.caja, eje) - q.caja[eje]) > TOCA && Math.abs(max(q.caja, eje) - p.caja[eje]) > TOCA) continue;
        const otros = EJES.filter((e) => e !== eje);
        const t = otros.map((e) => traslape(p.caja, q.caja, e));
        if (t[0] < 3 || t[1] < 3) continue;
        // El que llega de punta es `a`; el que recibe en su cara es `b`.
        const pLlega = p.ejeEspesor !== eje && p.rol !== 'pata';
        const qLlega = q.ejeEspesor !== eje && q.rol !== 'pata';
        let a = p;
        let b = q;
        if (pLlega && qLlega) { if (tam(p.caja, eje) < tam(q.caja, eje)) { a = q; b = p; } }
        else if (qLlega) { a = q; b = p; }
        else if (!pLlega) {
          if (p.rol === 'pata' && q.ejeEspesor === eje) { a = p; b = q; }
          else if (q.rol === 'pata' && p.ejeEspesor === eje) { a = q; b = p; }
          else continue; // dos caras encimadas: no es una unión de canto
        }
        const largoEje: Eje = t[0] >= t[1] ? otros[0] : otros[1];
        const cortoEje = largoEje === otros[0] ? otros[1] : otros[0];
        const ini = Math.max(a.caja[largoEje], b.caja[largoEje]);
        const largo = Math.max(t[0], t[1]);
        const plano = centro(a.caja, eje) < centro(b.caja, eje) ? b.caja[eje] : max(b.caja, eje);
        const corto = Math.max(a.caja[cortoEje], b.caja[cortoEje]) + Math.min(t[0], t[1]) / 2;
        const puntos = repartir(ini, largo, margenUnion, separacionUnion).map(
          (v) => ({ [eje]: plano, [largoEje]: v, [cortoEje]: corto }) as unknown as Punto3,
        );
        const deA = proyecto.piezas.find((z) => z.id === a.piezaId)?.unionId;
        const deB = proyecto.piezas.find((z) => z.id === b.piezaId)?.unionId;
        const unionId = a.grupo === 'cajon' ? proyecto.unionCajonId : deA ?? deB ?? proyecto.unionId;
        contactos.push({ a: a.id, b: b.id, eje, unionId, largo, puntos });
        break;
      }
    }
  }
  return contactos;
}

export const esEmbutida = (p: Proyecto, unionId: string) => !!p.uniones.find((u) => u.id === unionId)?.embutida;

/** Con unión embutida la pieza entra en la ranura: se corta más larga. */
export function aplicarEmbutidos(partes: Parte[], contactos: Contacto[], proyecto: Proyecto): Parte[] {
  const prof = proyecto.reglas.profEmbutido;
  const porId = new Map(partes.map((p) => [p.id, p]));
  const cajas = new Map(partes.map((p) => [p.id, p.caja]));
  for (const c of contactos) {
    if (!esEmbutida(proyecto, c.unionId)) continue;
    const haciaPositivo = centro(porId.get(c.a)!.caja, c.eje) < centro(porId.get(c.b)!.caja, c.eje);
    const cara = caraVecina(c.eje, haciaPositivo);
    // Una misma punta puede tocar dos piezas; solo se alarga una vez.
    const original = porId.get(c.a)!.caja;
    const actual = cajas.get(c.a)!;
    const yaAlargada = haciaPositivo ? max(actual, c.eje) > max(original, c.eje) : actual[c.eje] < original[c.eje];
    if (!yaAlargada) cajas.set(c.a, extender(actual, cara, prof));
  }
  return partes.map((p) => ({ ...p, caja: cajas.get(p.id)! }));
}
