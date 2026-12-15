import type { Material, Reglas, TipoPieza, Union } from './tipos';

/**
 * VALORES INICIALES. Son puntos de partida, no normas: cada taller debe
 * ajustarlos a su maquinaria, herrajes y proveedor. Todos se editan en la app.
 */
export const MATERIALES_INICIALES: Material[] = [
  { id: 'triplay-pino', nombre: 'Triplay de pino', tipo: 'tablero', espesores: [6, 9, 12, 15, 18], hoja: { largo: 2440, ancho: 1220 }, veta: true, color: '#e3bf86' },
  { id: 'mdf', nombre: 'MDF natural', tipo: 'tablero', espesores: [3, 5.5, 9, 12, 15, 18], hoja: { largo: 2440, ancho: 1220 }, veta: false, color: '#c9a77c' },
  { id: 'mel-nogal', nombre: 'Melamina nogal', tipo: 'tablero', espesores: [16, 19], hoja: { largo: 2440, ancho: 1220 }, veta: true, color: '#8f6443' },
  { id: 'mel-blanca', nombre: 'Melamina blanca', tipo: 'tablero', espesores: [16, 19], hoja: { largo: 2440, ancho: 1220 }, veta: false, color: '#eceae4' },
  { id: 'pino-macizo', nombre: 'Pino macizo', tipo: 'macizo', espesores: [19, 38, 45, 70], hoja: { largo: 2440, ancho: 200 }, veta: true, color: '#e8c98f' },
];

export const UNIONES_INICIALES: Union[] = [
  { id: 'tornillo', nombre: 'Tornillos', porPunto: [{ nombre: 'Tornillo para madera 4 × 50 mm', cantidad: 1 }], pegamento: false, indicacion: 'Haz un barreno guía y avellana antes de atornillar, para que el tablero no se abra.' },
  { id: 'tarugo', nombre: 'Tarugos con pegamento', porPunto: [{ nombre: 'Tarugo de madera 8 × 35 mm', cantidad: 1 }], pegamento: true, indicacion: 'Barrena las dos piezas usando los mismos centros. Pon pegamento, arma y prensa hasta que seque.' },
  { id: 'minifix', nombre: 'Minifix con tarugo', porPunto: [{ nombre: 'Minifix (caja y perno)', cantidad: 1 }, { nombre: 'Tarugo de madera 8 × 30 mm', cantidad: 1 }], pegamento: false, indicacion: 'Barrena la caja y el perno con la plantilla de tu fabricante. Coloca los tarugos guía y gira la caja para apretar.' },
  { id: 'confirmat', nombre: 'Tornillo confirmat', porPunto: [{ nombre: 'Tornillo confirmat 7 × 50 mm', cantidad: 1 }], pegamento: false, indicacion: 'Usa la broca escalonada para confirmat y atornilla sin forzar.' },
  { id: 'tope', nombre: 'A tope con pegamento y clavo', porPunto: [{ nombre: 'Clavo sin cabeza 38 mm', cantidad: 1 }], pegamento: true, indicacion: 'Aplica pegamento en el canto, alinea y clava. Limpia el exceso con un trapo húmedo.' },
  { id: 'embutida', nombre: 'Embutida en ranura', porPunto: [], pegamento: true, embutida: true, indicacion: 'Haz la ranura del ancho del tablero, prueba en seco, pega y prensa.' },
];

export const REGLAS_INICIALES: Reglas = {
  cubierta: 'sobre', base: 'entre', frentes: 'sobrepuesto', respaldo: 'sobrepuesto', fondoCajon: 'sobrepuesto',
  vueloFrente: 0, vueloLados: 0, profRanura: 6, holguraRanura: 1, distRanura: 10, profEmbutido: 5,
  alturaZoclo: 80, remetidoZoclo: 40, altoFaldon: 90,
  holguraFrentes: 2, holguraEntreFrentes: 3, alturaFrenteCajon: 180,
  holguraCorredera: 13, holguraFondoCorredera: 10, largosCorredera: [250, 300, 350, 400, 450, 500, 550, 600],
  reduccionCaja: 40, holguraVerticalCaja: 10, holguraRepisaMovil: 1, remetidoRepisaMovil: 10,
  margenUnion: 50, separacionUnion: 200, separacionRespaldo: 150,
  bisagras2: 900, bisagras3: 1600, bisagras4: 2000, tornillosPorBisagra: 4, tornillosPorCorredera: 8,
  claroMaxRepisa: 800, anchoMaxPuerta: 600, tolerancia: 0.5,
  kerf: 3, refilado: 10, canto: 0.5, descontarCanto: false,
};

type ClaveNumerica = { [K in keyof Reglas]: Reglas[K] extends number ? K : never }[keyof Reglas];
type ClaveOpcion = 'cubierta' | 'base' | 'frentes' | 'respaldo' | 'fondoCajon';

export interface CampoRegla {
  clave: ClaveNumerica;
  nombre: string;
  ayuda: string;
  /** false = es un conteo, no una medida */
  esMedida?: boolean;
}

export const OPCIONES_CONSTRUCCION: { clave: ClaveOpcion; nombre: string; ayuda: string; opciones: [string, string][] }[] = [
  { clave: 'cubierta', nombre: 'Cubierta', ayuda: 'Sobre los costados tapa sus cantos; entre costados deja los costados a todo lo alto.', opciones: [['sobre', 'Sobre los costados'], ['entre', 'Entre los costados']] },
  { clave: 'base', nombre: 'Base', ayuda: 'Debajo, los costados se apoyan sobre ella.', opciones: [['entre', 'Entre los costados'], ['debajo', 'Debajo de los costados']] },
  { clave: 'frentes', nombre: 'Puertas y frentes', ayuda: 'Sobrepuestos tapan los cantos del mueble; interiores quedan al ras.', opciones: [['sobrepuesto', 'Sobrepuestos'], ['interior', 'Interiores']] },
  { clave: 'respaldo', nombre: 'Respaldo', ayuda: 'Cómo se fija el tablero trasero.', opciones: [['sobrepuesto', 'Sobrepuesto atrás'], ['interior', 'Entre las piezas'], ['ranura', 'En ranura']] },
  { clave: 'fondoCajon', nombre: 'Fondo de cajón', ayuda: 'Cómo se fija el fondo a la caja del cajón.', opciones: [['sobrepuesto', 'Sobrepuesto abajo'], ['ranura', 'En ranura']] },
];

export const GRUPOS_REGLAS: { titulo: string; campos: CampoRegla[] }[] = [
  { titulo: 'Puertas y cajones', campos: [
    { clave: 'holguraFrentes', nombre: 'Holgura en la orilla de frentes', ayuda: 'Espacio libre alrededor de puertas y frentes. Inicial: 2 mm, para poder ajustar sin que rocen.' },
    { clave: 'holguraEntreFrentes', nombre: 'Separación entre frentes', ayuda: 'Hueco entre dos puertas o dos cajones vecinos. Inicial: 3 mm.' },
    { clave: 'alturaFrenteCajon', nombre: 'Alto inicial del frente de cajón', ayuda: 'Se usa al soltar un cajón nuevo. Inicial: 180 mm; cámbialo a tu gusto.' },
    { clave: 'holguraCorredera', nombre: 'Holgura de corredera por lado', ayuda: 'Espacio entre la caja del cajón y el mueble. Inicial: 13 mm; confirma el dato en la ficha de tu corredera.' },
    { clave: 'holguraFondoCorredera', nombre: 'Holgura detrás de la corredera', ayuda: 'Espacio libre entre el cajón cerrado y el respaldo. Inicial: 10 mm.' },
    { clave: 'reduccionCaja', nombre: 'Diferencia entre frente y caja', ayuda: 'Cuánto más baja es la caja que el frente, en total. Inicial: 40 mm.' },
    { clave: 'holguraVerticalCaja', nombre: 'Holgura vertical de la caja', ayuda: 'Espacio mínimo arriba y abajo de la caja del cajón. Inicial: 10 mm.' },
    { clave: 'anchoMaxPuerta', nombre: 'Ancho máximo sugerido de puerta', ayuda: 'La app avisa si una hoja lo rebasa. Inicial: 600 mm.' },
  ] },
  { titulo: 'Repisas, respaldo y cubierta', campos: [
    { clave: 'holguraRepisaMovil', nombre: 'Holgura de repisa móvil por lado', ayuda: 'Para poder meterla y sacarla. Inicial: 1 mm.' },
    { clave: 'remetidoRepisaMovil', nombre: 'Remetido de repisa móvil', ayuda: 'Cuánto queda hacia adentro del frente. Inicial: 10 mm.' },
    { clave: 'claroMaxRepisa', nombre: 'Claro máximo sugerido de repisa', ayuda: 'Arriba de este largo la app avisa que podría pandearse. Inicial: 800 mm; depende del material y la carga.' },
    { clave: 'vueloFrente', nombre: 'Vuelo de la cubierta al frente', ayuda: 'Cuánto sobresale la cubierta al frente. En mesas con patas también aplica atrás.' },
    { clave: 'vueloLados', nombre: 'Vuelo de la cubierta a los lados', ayuda: 'Cuánto sobresale la cubierta en cada lado.' },
    { clave: 'profRanura', nombre: 'Profundidad de ranura del respaldo', ayuda: 'Solo con respaldo o fondo en ranura. Inicial: 6 mm.' },
    { clave: 'holguraRanura', nombre: 'Holgura dentro de la ranura', ayuda: 'Espacio libre al fondo de la ranura. Inicial: 1 mm.' },
    { clave: 'distRanura', nombre: 'Distancia de la ranura a la orilla', ayuda: 'Medida desde la orilla hasta la ranura. Inicial: 10 mm.' },
    { clave: 'profEmbutido', nombre: 'Profundidad de unión embutida', ayuda: 'Cuánto entra cada pieza en la ranura; se suma a su largo de corte. Inicial: 5 mm.' },
    { clave: 'alturaZoclo', nombre: 'Altura del zoclo', ayuda: 'Altura a la que sube la base cuando hay zoclo. Inicial: 80 mm.' },
    { clave: 'remetidoZoclo', nombre: 'Remetido del zoclo', ayuda: 'Espacio para la punta del pie. Inicial: 40 mm.' },
    { clave: 'altoFaldon', nombre: 'Alto de faldón y travesaño', ayuda: 'Se usa en mesas y refuerzos. Inicial: 90 mm.' },
  ] },
  { titulo: 'Uniones y herrajes', campos: [
    { clave: 'margenUnion', nombre: 'Distancia de la unión a la orilla', ayuda: 'Del extremo al primer tornillo, tarugo o minifix. Inicial: 50 mm.' },
    { clave: 'separacionUnion', nombre: 'Separación máxima entre uniones', ayuda: 'Define cuántos puntos lleva cada unión. Inicial: 200 mm.' },
    { clave: 'separacionRespaldo', nombre: 'Separación de fijación del respaldo', ayuda: 'Distancia máxima entre tornillos del respaldo. Inicial: 150 mm.' },
    { clave: 'bisagras2', nombre: 'Puerta con 2 bisagras, hasta', ayuda: 'Alto máximo de puerta con 2 bisagras. Inicial: 900 mm; revisa también el peso.' },
    { clave: 'bisagras3', nombre: 'Puerta con 3 bisagras, hasta', ayuda: 'Inicial: 1600 mm.' },
    { clave: 'bisagras4', nombre: 'Puerta con 4 bisagras, hasta', ayuda: 'Arriba de esta medida se calculan 5. Inicial: 2000 mm.' },
    { clave: 'tornillosPorBisagra', nombre: 'Tornillos por bisagra', ayuda: 'Inicial: 4. Cuenta los de tu herraje.', esMedida: false },
    { clave: 'tornillosPorCorredera', nombre: 'Tornillos por par de correderas', ayuda: 'Inicial: 8. Cuenta los de tu herraje.', esMedida: false },
  ] },
  { titulo: 'Corte y tolerancia', campos: [
    { clave: 'kerf', nombre: 'Margen de corte (kerf)', ayuda: 'Lo que se come el disco en cada corte. Inicial: 3 mm; mide el de tu disco.' },
    { clave: 'refilado', nombre: 'Refilado de la hoja', ayuda: 'Orilla que se desperdicia en cada lado de la hoja. Inicial: 10 mm.' },
    { clave: 'canto', nombre: 'Espesor del cubrecanto', ayuda: 'Inicial: 0.5 mm.' },
    { clave: 'tolerancia', nombre: 'Tolerancia de revisión', ayuda: 'Encimes menores a esta medida no se marcan como choque. Inicial: 0.5 mm.' },
  ] },
];

export const NOMBRES_TIPO: Record<TipoPieza, string> = {
  costado: 'Costado', cubierta: 'Cubierta', base: 'Base', division: 'División', repisa: 'Repisa', respaldo: 'Respaldo',
  puerta: 'Puerta', cajon: 'Cajón', zoclo: 'Zoclo', travesano: 'Travesaño', patas: 'Patas', faldones: 'Faldones',
};
