/** Revisa el diseño y explica cada problema en lenguaje de taller. */
import type { Aviso, Modelo, Parte, Proyecto } from './tipos';
import type { GrupoDespiece } from './despiece';
import { EJES, tam, traslape } from './geometria';
import { conUnidad } from './unidades';
import { esEmbutida } from './uniones';

const DENTRO = 0.2;

export function validar(p: Proyecto, modelo: Modelo, despiece: GrupoDespiece[]): Aviso[] {
  const avisos: Aviso[] = [...modelo.problemas];
  const { partes, contactos } = modelo;
  const R = p.reglas;
  const u = (n: number) => conUnidad(n, p.unidad);
  const add = (nivel: Aviso['nivel'], codigo: string, mensaje: string, ayuda: string, ps: Parte[] = [], piezaId?: string) =>
    avisos.push({ nivel, codigo, mensaje, ayuda, partes: ps.map((x) => x.id), piezaId: piezaId ?? ps[0]?.piezaId });

  const { ancho, alto, profundidad } = p.medidas;
  if (![ancho, alto, profundidad].every((n) => Number.isFinite(n) && n > 0)) {
    add('error', 'medidas', 'Faltan medidas generales.', 'Escribe ancho, alto y profundidad mayores que cero.');
    return avisos;
  }
  if (!p.piezas.length) {
    add('info', 'vacio', 'El mueble todavía no tiene piezas.', 'Arrastra un costado desde la biblioteca para empezar.');
    return avisos;
  }

  // Datos de material
  for (const q of p.piezas) {
    const revisar = (id: string, esp: number, que: string) => {
      const m = p.materiales.find((x) => x.id === id);
      if (!m) add('error', 'material', `${que} no tiene material.`, 'Elige un material en el panel de la pieza.', [], q.id);
      else if (!m.espesores.includes(esp)) add('aviso', 'espesor', `${que} usa ${u(esp)}, un espesor que no está en la lista de ${m.nombre}.`, 'Elige otro espesor o agrégalo en Materiales.', [], q.id);
    };
    revisar(q.materialId, q.espesor, `“${q.nombre}”`);
    if (q.tipo === 'cajon' && q.caja) {
      revisar(q.caja.materialId, q.caja.espesor, `La caja de “${q.nombre}”`);
      revisar(q.caja.fondoMaterialId, q.caja.fondoEspesor, `El fondo de “${q.nombre}”`);
    }
  }

  // Medidas imposibles
  const malas = new Set<string>();
  for (const a of partes) {
    if (EJES.some((e) => !(tam(a.caja, e) > 0))) {
      malas.add(a.id);
      add('error', 'imposible', `“${a.nombre}” queda con una medida de cero o negativa.`, 'No hay espacio suficiente. Agranda el mueble, baja el espesor o mueve la pieza.', [a]);
    }
  }
  const validas = partes.filter((a) => !malas.has(a.id));

  // Fuera de las medidas generales
  const lim = { x: ancho, y: alto, z: profundidad };
  for (const a of validas) {
    const fuera = EJES.filter((e) => a.caja[e] < -R.tolerancia || a.caja[e] + tam(a.caja, e) > lim[e] + R.tolerancia);
    if (fuera.length) {
      const nombres = { x: 'ancho', y: 'alto', z: 'fondo' };
      add('error', 'fuera', `“${a.nombre}” se sale de las medidas generales (${fuera.map((e) => nombres[e]).join(' y ')}).`, 'Cambia su medida o posición, o regrésala a automático.', [a]);
    }
  }

  // Choques
  const permitido = (a: Parte, b: Parte): number => {
    const par = new Set([a.rol, b.rol]);
    if (par.has('respaldo') && R.respaldo === 'ranura') return R.profRanura;
    if (par.has('cajon-fondo') && R.fondoCajon === 'ranura' && a.piezaId === b.piezaId) return R.profRanura;
    const c = contactos.find((x) => (x.a === a.id && x.b === b.id) || (x.a === b.id && x.b === a.id));
    return c && esEmbutida(p, c.unionId) ? R.profEmbutido : 0;
  };
  const choques = new Map<string, { a: Parte; b: Parte; mm: number }>();
  for (let i = 0; i < validas.length; i++) {
    for (let j = i + 1; j < validas.length; j++) {
      const a = validas[i];
      const b = validas[j];
      const encima = Math.min(...EJES.map((e) => traslape(a.caja, b.caja, e)));
      if (encima <= Math.max(R.tolerancia, DENTRO) || encima <= permitido(a, b) + DENTRO) continue;
      // Un aviso por par de piezas, aunque choquen varios de sus tableros.
      const k = `${a.piezaId}|${b.piezaId}`;
      const previo = choques.get(k);
      if (!previo || previo.mm < encima) choques.set(k, { a, b, mm: encima });
    }
  }
  for (const { a, b, mm } of choques.values()) {
    add('error', 'choque', `“${a.nombre}” choca con “${b.nombre}”: se enciman ${u(mm)}.`, 'Mueve una de las dos o ajusta su medida.', [a, b]);
  }

  // Piezas sueltas
  for (const a of validas.filter((x) => x.grupo === 'estructura' && !x.movil)) {
    const toca = a.rol === 'respaldo'
      ? validas.some((b) => b !== a && b.grupo === 'estructura' && EJES.every((e) => traslape(a.caja, b.caja, e) >= -0.1))
      : contactos.some((c) => c.a === a.id || c.b === a.id);
    if (!toca) {
      const sola = partes.filter((x) => x.grupo === 'estructura').length === 1;
      if (!sola) add('aviso', 'suelta', `“${a.nombre}” no se une con ninguna otra pieza.`, 'Acércala hasta que toque, o agrega la pieza que la sostiene.', [a]);
    }
  }

  // Embutidos demasiado profundos
  for (const c of contactos.filter((x) => esEmbutida(p, x.unionId))) {
    const b = partes.find((x) => x.id === c.b)!;
    const opuesto = contactos.some((x) => x !== c && x.b === c.b && esEmbutida(p, x.unionId) && x.eje === c.eje && x.puntos[0][x.eje] !== c.puntos[0][c.eje]);
    if (R.profEmbutido * (opuesto ? 2 : 1) >= b.espesor - 2) {
      add('error', 'embutido', `La ranura de ${u(R.profEmbutido)} debilita o atraviesa “${b.nombre}”.`, 'Baja la profundidad de unión embutida en Reglas o usa un tablero más grueso.', [b]);
    }
  }
  if (R.respaldo === 'ranura' && partes.some((x) => x.rol === 'respaldo')) {
    const b = partes.find((x) => ['costado', 'cubierta', 'base'].includes(x.rol) && R.profRanura >= x.espesor - 2);
    if (b) add('error', 'ranura', `La ranura del respaldo atraviesa “${b.nombre}”.`, 'Baja la profundidad de ranura en Reglas.', [b]);
  }

  // Estructura incompleta
  const tiene = (t: string) => p.piezas.some((q) => q.tipo === t);
  const costados = partes.filter((a) => a.rol === 'costado').length;
  if (!tiene('patas') && costados < 2) add('aviso', 'incompleto', costados ? 'Falta un costado.' : 'El mueble no tiene costados ni patas.', 'Agrega las piezas que sostienen el mueble.');
  if (!tiene('cubierta') && !tiene('base')) add('aviso', 'incompleto', 'El mueble no tiene cubierta ni base.', 'Agrega al menos una para que la estructura quede firme.');
  if (!tiene('patas') && !tiene('respaldo') && !tiene('travesano')) add('aviso', 'escuadra', 'El mueble no tiene respaldo ni travesaño.', 'Uno de los dos ayuda a que no se descuadre de lado a lado.');

  // Criterios de uso
  for (const a of validas) {
    if ((a.rol === 'repisa' || a.rol === 'base') && a.caja.w > R.claroMaxRepisa) {
      const apoyada = partes.some((d) => d.rol === 'division' && Math.abs(d.caja.y + d.caja.h - a.caja.y) < 0.2 && d.caja.x > a.caja.x && d.caja.x < a.caja.x + a.caja.w);
      const enPiso = a.caja.y < 1;
      if (!apoyada && !enPiso) add('aviso', 'claro', `“${a.nombre}” mide ${u(a.caja.w)} sin apoyo y podría pandearse.`, `Agrega una división o usa más espesor. El límite de ${u(R.claroMaxRepisa)} se cambia en Reglas.`, [a]);
    }
    if (a.rol === 'puerta' && a.caja.w > R.anchoMaxPuerta) add('aviso', 'puerta', `“${a.nombre}” mide ${u(a.caja.w)} de ancho.`, `Es más que los ${u(R.anchoMaxPuerta)} sugeridos en Reglas. Considera usar dos hojas.`, [a]);
    if (a.rol === 'cajon-lateral' && a.caja.h < 40 && a.id.endsWith('izq')) add('aviso', 'cajon-bajo', `La caja de “${p.piezas.find((q) => q.id === a.piezaId)?.nombre}” queda de solo ${u(a.caja.h)} de alto.`, 'Aumenta el alto del frente o baja la diferencia entre frente y caja en Reglas.', [a]);
  }
  for (const [id, largo] of Object.entries(modelo.correderas)) {
    const caja = partes.find((a) => a.id === `${id}:izq`);
    const q = p.piezas.find((x) => x.id === id);
    if (q?.caja?.corredera && caja && caja.caja.z < 0) add('error', 'corredera', `La corredera de ${u(largo)} no cabe en “${q.nombre}”.`, 'Elige una más corta o déjala en automático.', [caja]);
  }

  for (const g of despiece) {
    const mat = p.materiales.find((m) => m.id === g.materialId)!;
    for (const c of g.noCaben) {
      if (c.largo <= 0 || c.ancho <= 0) continue;
      add('error', 'hoja', `“${c.nombre}” (${u(c.largo)} × ${u(c.ancho)}) no cabe en una hoja de ${mat.nombre}.`, mat.veta ? 'Revisa la medida de la hoja en Materiales, gira la veta o divide la pieza.' : 'Revisa la medida de la hoja en Materiales o divide la pieza.', partes.filter((a) => c.partes.includes(a.id)));
    }
  }
  const peso = { error: 0, aviso: 1, info: 2 };
  return avisos.sort((a, b) => peso[a.nivel] - peso[b.nivel]);
}
