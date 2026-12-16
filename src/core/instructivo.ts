/** Instructivo de armado: los pasos salen de las piezas y uniones reales del diseño. */
import type { Contacto, Modelo, Parte, Proyecto, RolParte } from './tipos';
import type { Corte } from './cortes';
import { codigoDe } from './cortes';
import type { Herraje } from './herrajes';
import { CLAVO_FONDO, Conteo, TORNILLO_RESPALDO, bisagrasPorPuerta, fijacionesContorno, nombreCorredera, sumarJaladera, sumarUniones } from './herrajes';
import { bisagraDe, jaladeraDe } from './accesorios';
import { conUnidad } from './unidades';

export interface Paso {
  titulo: string;
  texto: string[];
  consejo?: string;
  /** piezas que se colocan en este paso y piezas que ya estaban armadas */
  nuevas: string[];
  puestas: string[];
  herrajes: Herraje[];
}

export function generarInstructivo(modelo: Modelo, cortes: Corte[], p: Proyecto): Paso[] {
  const { partes, contactos } = modelo;
  if (!partes.length) return [];
  const R = p.reglas;
  const u = (n: number) => conUnidad(n, p.unidad);
  const pasos: Paso[] = [];
  let puestas: string[] = [];
  const cod = (a: Parte) => `${a.nombre} (${codigoDe(cortes, a.id)})`;
  const lista = (ps: Parte[]) => {
    const n = ps.map(cod);
    return n.length < 2 ? n.join('') : `${n.slice(0, -1).join(', ')} y ${n.at(-1)}`;
  };
  const de = (...roles: RolParte[]) => partes.filter((a) => roles.includes(a.rol));
  const usadas = new Set<Contacto>();

  const paso = (titulo: string, texto: string[], nuevas: Parte[], extra: (c: Conteo) => void = () => {}, consejo?: string, acumula = true) => {
    const c = new Conteo();
    extra(c);
    const ids = nuevas.map((a) => a.id);
    pasos.push({ titulo, texto, consejo, nuevas: ids, puestas: [...puestas], herrajes: c.lista() });
    if (acumula) puestas = [...puestas, ...ids];
  };
  /** Uniones que se cierran al poner estas piezas junto con las ya armadas. */
  const unionesCon = (nuevas: Parte[]) => {
    const n = new Set(nuevas.map((a) => a.id));
    const todas = new Set([...puestas, ...n]);
    const r = contactos.filter((c) => !usadas.has(c) && todas.has(c.a) && todas.has(c.b) && (n.has(c.a) || n.has(c.b)));
    r.forEach((c) => usadas.add(c));
    return r;
  };
  const indicaciones = (cs: Contacto[]) => [...new Set(cs.map((c) => c.unionId))].map((id) => {
    const un = p.uniones.find((x) => x.id === id);
    return un ? `${un.nombre}: ${un.indicacion}` : '';
  }).filter(Boolean);
  const armar = (titulo: string, intro: string[], nuevas: Parte[], consejo?: string) => {
    if (!nuevas.length) return;
    const cs = unionesCon(nuevas);
    paso(titulo, [...intro, ...indicaciones(cs)], nuevas, (c) => sumarUniones(c, cs, p, 'este paso'), consejo);
  };

  // Preparación
  const total = cortes.reduce((s, c) => s + c.cantidad, 0);
  const conCanto = cortes.filter((c) => c.cantoAncho + c.cantoLargo > 0);
  paso('Corta y marca las piezas', [
    `Corta las ${total} piezas de la lista de cortes y escribe en cada una su letra (A a ${cortes.at(-1)!.codigo}).`,
    'Mide de nuevo antes de seguir: piezas iguales deben quedar idénticas.',
    ...(conCanto.length ? [`Pega el cubrecanto en las piezas ${conCanto.map((c) => c.codigo).join(', ')}, en las orillas que indica la lista.`] : []),
  ], [], undefined, 'Revisa que las hojas estén a escuadra antes del primer corte.');

  if (contactos.length) {
    const ranuras: string[] = [];
    if (R.respaldo === 'ranura' && de('respaldo').length) ranuras.push(`Haz la ranura del respaldo en costados, cubierta y base: ${u(R.profRanura)} de profundidad, a ${u(R.distRanura)} de la orilla trasera.`);
    if (R.fondoCajon === 'ranura' && de('cajon-fondo').length) ranuras.push(`Haz la ranura del fondo en las cuatro paredes de cada cajón: ${u(R.profRanura)} de profundidad, a ${u(R.distRanura)} de la orilla inferior.`);
    if (contactos.some((c) => p.uniones.find((x) => x.id === c.unionId)?.embutida)) ranuras.push(`Haz las ranuras de las uniones embutidas con ${u(R.profEmbutido)} de profundidad.`);
    paso('Marca y barrena', [
      'Pasa a cada tablero los centros que aparecen en las hojas de “Piezas a detalle”.',
      'Presenta las piezas en seco, sin pegamento ni tornillos, y confirma que coinciden.',
      ...ranuras,
    ], [], undefined, 'Pon un tope en la broca para no atravesar el tablero.');
  }

  // Correderas antes de cerrar el mueble
  const cajones = p.piezas.filter((q) => q.tipo === 'cajon');
  if (cajones.length) {
    paso('Atornilla las correderas al mueble', [
      'Es más fácil hacerlo antes de cerrar la estructura, con los costados acostados.',
      ...cajones.map((q) => {
        const lat = partes.find((a) => a.id === `${q.id}:izq`)!.caja;
        return `${q.nombre}: traza una línea a ${u(lat.y + lat.h / 2)} del piso del mueble terminado. Ahí va el centro de la corredera de ${u(modelo.correderas[q.id])}.`;
      }),
      'Alinea la punta de la corredera con el frente del cuerpo y comprueba que las dos queden a la misma altura.',
    ], [], (c) => cajones.forEach((q) => {
      c.sumar(nombreCorredera(modelo.correderas[q.id], p), 1, 'este paso', 'par');
      c.sumar('Tornillo para corredera', R.tornillosPorCorredera, 'este paso');
    }), 'Sigue la ficha de tu corredera: la posición exacta de los barrenos cambia según la marca.');
  }

  // Estructura
  const patas = de('pata');
  const faldones = de('faldon');
  if (patas.length) {
    const lateral = faldones.filter((f) => f.ejeEspesor === 'x');
    const resto = faldones.filter((f) => f.ejeEspesor === 'z');
    if (faldones.length) {
      armar('Arma los dos lados con sus patas', [`Une las patas con ${lista(lateral)} para formar dos marcos.`, 'Déjalos acostados sobre una superficie plana y revisa que no queden torcidos.'], [...patas, ...lateral]);
      armar('Une los dos marcos', [`Coloca ${lista(resto)} entre los marcos.`], resto, 'Comprueba que las cuatro patas apoyen parejo antes de apretar.');
    } else armar('Coloca las patas', [`Presenta ${lista(patas)} en su posición.`], patas);
  }
  const costados = de('costado');
  const bases = de('base');
  const zoclos = de('zoclo');
  if (costados.length || bases.length) {
    armar(bases.length ? 'Une los costados con la base' : 'Coloca los costados', [
      `Coloca ${lista([...costados, ...bases])}.`,
      'Cuida que los cantos del frente queden al ras.',
      ...(bases.length && bases[0].caja.y > 1 ? [`La cara de abajo de la base queda a ${u(bases[0].caja.y)} del piso.`] : []),
    ], [...costados, ...bases], 'Pide ayuda o usa prensas para que los costados no se abran.');
  }
  armar('Coloca el zoclo', [`Fija ${lista(zoclos)} debajo de la base, remetido ${u(R.remetidoZoclo)} del frente.`], zoclos);
  const interior = partes.filter((a) => ['division', 'travesano'].includes(a.rol) || (a.rol === 'repisa' && !a.movil));
  armar('Coloca el interior fijo', [
    `Fija ${lista(interior)}.`,
    ...interior.map((a) => (a.rol === 'division'
      ? `${a.nombre}: su cara izquierda va a ${u(a.caja.x)} del lado izquierdo del mueble.`
      : `${a.nombre}: su cara inferior va a ${u(a.caja.y)} del piso.`)),
  ], interior);

  const respaldo = de('respaldo');
  const ponerRespaldo = () => {
    if (!respaldo.length) return;
    const r = respaldo[0].caja;
    const diagonal = Math.round(Math.hypot(r.w, r.h));
    paso('Escuadra el mueble y fija el respaldo', [
      R.respaldo === 'ranura'
        ? `Desliza ${lista(respaldo)} en las ranuras antes de cerrar la última pieza del cuerpo, sin pegarlo.`
        : `Coloca ${lista(respaldo)} por la parte de atrás.`,
      `Mide las dos diagonales: deben ser iguales (en el respaldo, unos ${u(diagonal)}). Si no, empuja la esquina de la diagonal más larga.`,
      ...(R.respaldo === 'ranura' ? [] : [`Fíjalo por todo el contorno, con separación máxima de ${u(R.separacionRespaldo)}.`]),
    ], respaldo, (c) => { if (R.respaldo !== 'ranura') respaldo.forEach((a) => c.sumar(TORNILLO_RESPALDO, fijacionesContorno(a.caja.w, a.caja.h, p), 'este paso')); },
    'El respaldo mantiene el mueble a escuadra. No te saltes las diagonales.');
  };
  // En ranura, el respaldo entra por arriba antes de cerrar con la cubierta.
  if (R.respaldo === 'ranura') ponerRespaldo();
  const tapas = de('cubierta');
  armar('Coloca la cubierta', [
    `Presenta ${lista(tapas)}, céntrala y fíjala.`,
    ...(R.cubierta === 'sobre' && (R.vueloFrente || R.vueloLados) ? [`Debe sobresalir ${u(R.vueloFrente)} al frente y ${u(R.vueloLados)} a cada lado.`] : []),
    ...(R.cubierta === 'sobre' && R.frentes === 'sobrepuesto' && !R.vueloFrente && partes.some((a) => a.grupo !== 'estructura') ? ['La cubierta sobresale al frente el espesor de las puertas o cajones: es correcto.'] : []),
  ], tapas, R.cubierta === 'sobre' ? 'Si no quieres ver tornillos arriba, usa tarugos o minifix en los costados, o tapa los tornillos con botones.' : undefined);

  if (R.respaldo !== 'ranura') ponerRespaldo();

  // Cajones
  if (cajones.length) {
    const cajas = de('cajon-lateral', 'cajon-contrafrente', 'cajon-trasera', 'cajon-fondo');
    const cs = unionesCon(cajas);
    const uno = cajones.length === 1;
    paso(uno ? 'Arma la caja del cajón' : `Arma las ${cajones.length} cajas de cajón`, [
      `Coloca la trasera y el contrafrente entre los dos laterales${uno ? `: ${lista(cajas.filter((a) => a.rol !== 'cajon-fondo'))}` : ', con las piezas de cada cajón según la lista de cortes'}.`,
      ...indicaciones(cs),
      R.fondoCajon === 'ranura' ? 'Desliza el fondo en la ranura antes de cerrar la última pared.' : 'Revisa la escuadra midiendo diagonales y fija el fondo por abajo.',
    ], cajas, (c) => {
      sumarUniones(c, cs, p, 'este paso');
      if (R.fondoCajon === 'sobrepuesto') de('cajon-fondo').forEach((f) => c.sumar(CLAVO_FONDO, fijacionesContorno(f.caja.w, f.caja.d, p), 'este paso'));
    });
    const frentes = de('cajon-frente');
    paso(uno ? 'Mete el cajón y ajusta su frente' : 'Mete los cajones y ajusta sus frentes', [
      `Fija la parte móvil de la corredera a ${uno ? 'la caja' : 'cada caja'}, mete ${uno ? 'el cajón' : 'los cajones'} y comprueba que corra suave.`,
      `Presenta ${lista(frentes)} dejando ${u(R.holguraFrentes)} libres en las orillas${frentes.length > 1 ? ` y ${u(R.holguraEntreFrentes)} entre frentes` : ''}.`,
      cajones.some((q) => jaladeraDe(p, q)) ? 'Atornilla el frente desde adentro de la caja y coloca la jaladera.' : 'Atornilla el frente desde adentro de la caja.',
    ], frentes, (c) => {
      c.sumar('Tornillo para fijar frente de cajón', 4 * cajones.length, 'este paso');
      cajones.forEach((q) => sumarJaladera(c, p, q.id, 'este paso'));
    }, 'Usa cinta doble cara o calzas para detener el frente mientras lo atornillas.');
  }

  const moviles = partes.filter((a) => a.movil);
  if (moviles.length) {
    paso('Coloca las repisas móviles', [
      `Pon cuatro soportes por repisa y apoya ${lista(moviles)}.`,
      ...moviles.map((a) => `${a.nombre}: su cara inferior va a ${u(a.caja.y)} del piso.`),
    ], moviles, (c) => c.sumar('Soporte para repisa', 4 * moviles.length, 'este paso'));
  }
  const puertas = de('puerta');
  if (puertas.length) {
    paso(puertas.length === 1 ? 'Coloca la puerta' : 'Coloca las puertas', [
      ...puertas.map((a) => `${cod(a)}: lleva ${bisagrasPorPuerta(a.caja.h, p)} bisagras.`),
      `Cuelga y ajusta hasta dejar ${u(R.holguraFrentes)} libres en las orillas${puertas.length > 1 ? ` y ${u(R.holguraEntreFrentes)} entre puertas` : ''}.`,
      ...(puertas.some((a) => jaladeraDe(p, p.piezas.find((x) => x.id === a.piezaId))) ? ['Coloca la jaladera al final, con la puerta ya alineada.'] : []),
    ], puertas, (c) => puertas.forEach((a) => {
      const n = bisagrasPorPuerta(a.caja.h, p);
      c.sumar(bisagraDe(p, p.piezas.find((x) => x.id === a.piezaId)).nombre, n, 'este paso');
      c.sumar('Tornillo para bisagra', n * R.tornillosPorBisagra, 'este paso');
      sumarJaladera(c, p, a.piezaId, 'este paso');
    }), 'Barrena la cazoleta con las medidas de la ficha de tu bisagra: cambian según la marca y el tipo.');
  }
  paso('Revisión final', [
    'Aprieta todas las uniones y limpia restos de pegamento.',
    'Comprueba que nada roce ni quede flojo, y que el mueble apoye parejo.',
    ...(p.medidas.alto > 2 * p.medidas.profundidad && p.medidas.alto > 900 ? ['Es un mueble alto y angosto: fíjalo a la pared para que no se voltee.'] : []),
  ], [], undefined, undefined);
  return pasos;
}
