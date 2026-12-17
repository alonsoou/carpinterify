/**
 * Modelo de datos. Todas las medidas internas están en milímetros.
 *
 * Ejes: X = ancho (0 a la izquierda), Y = alto (0 en el piso),
 *       Z = profundidad (0 en la parte de atrás, crece hacia el frente).
 */

export type Eje = 'x' | 'y' | 'z';
export type Cara = 'x-' | 'x+' | 'y-' | 'y+' | 'z-' | 'z+';
export type Unidad = 'mm' | 'cm' | 'in';

export interface Caja {
  x: number; y: number; z: number;
  /** ancho (X), alto (Y), profundidad (Z) */
  w: number; h: number; d: number;
}

export interface Punto3 { x: number; y: number; z: number }

export type TipoPieza =
  | 'costado' | 'cubierta' | 'base' | 'division' | 'repisa' | 'respaldo'
  | 'puerta' | 'cajon' | 'zoclo' | 'travesano' | 'patas' | 'faldones';

export interface Material {
  id: string;
  nombre: string;
  tipo: 'tablero' | 'macizo';
  espesores: number[];
  /** Medida comercial de la hoja. El largo corre en el sentido de la veta. */
  hoja: { largo: number; ancho: number };
  veta: boolean;
  color: string;
}

/** Lo que el usuario coloca. Un valor ausente en `fijo` significa "automático". */
export interface Pieza {
  id: string;
  tipo: TipoPieza;
  nombre: string;
  materialId: string;
  espesor: number;
  /** Dónde se soltó la pieza, como fracción del ancho (u) y del alto (v). */
  ancla: { u: number; v: number };
  fijo: Partial<Caja>;
  unionId?: string;
  girarVeta?: boolean;
  cantos?: Cara[];
  /** repisa: true = fija (estructural); false = móvil sobre soportes */
  fija?: boolean;
  /** travesaño */
  ubicacion?: 'frente' | 'atras';
  /** puerta */
  hojas?: 1 | 2;
  abre?: 'izq' | 'der';
  /** puerta y cajón: id del catálogo, 'ninguna' o ausente para usar la del mueble */
  jaladera?: string;
  /** puerta: id del catálogo o ausente para usar la del mueble */
  bisagra?: string;
  /** cajón */
  caja?: { materialId: string; espesor: number; fondoMaterialId: string; fondoEspesor: number; corredera?: number };
}

export interface Union {
  id: string;
  nombre: string;
  /** Herrajes que se consumen por cada punto de unión. Nombres editables. */
  porPunto: { nombre: string; cantidad: number }[];
  pegamento: boolean;
  /** true = la pieza entra en una ranura y por eso se corta más larga */
  embutida?: boolean;
  indicacion: string;
}

export interface Reglas {
  cubierta: 'sobre' | 'entre';
  base: 'entre' | 'debajo';
  frentes: 'sobrepuesto' | 'interior';
  respaldo: 'sobrepuesto' | 'interior' | 'ranura';
  fondoCajon: 'sobrepuesto' | 'ranura';

  vueloFrente: number;
  vueloLados: number;
  profRanura: number;
  holguraRanura: number;
  distRanura: number;
  profEmbutido: number;
  alturaZoclo: number;
  remetidoZoclo: number;
  altoFaldon: number;

  holguraFrentes: number;
  holguraEntreFrentes: number;
  alturaFrenteCajon: number;
  holguraCorredera: number;
  holguraFondoCorredera: number;
  largosCorredera: number[];
  reduccionCaja: number;
  holguraVerticalCaja: number;
  holguraRepisaMovil: number;
  remetidoRepisaMovil: number;

  margenUnion: number;
  separacionUnion: number;
  separacionRespaldo: number;
  bisagras2: number;
  bisagras3: number;
  bisagras4: number;
  tornillosPorBisagra: number;
  tornillosPorCorredera: number;
  claroMaxRepisa: number;
  anchoMaxPuerta: number;
  tolerancia: number;

  kerf: number;
  refilado: number;
  canto: number;
  descontarCanto: boolean;
}

export interface Proyecto {
  version: 1;
  id: string;
  nombre: string;
  tipoMueble: string;
  medidas: { ancho: number; alto: number; profundidad: number };
  unidad: Unidad;
  cuadricula: number;
  papel: 'carta' | 'a4';
  unionId: string;
  unionCajonId: string;
  reglas: Reglas;
  materiales: Material[];
  uniones: Union[];
  piezas: Pieza[];
  /** Bisagra y jaladera que se usan si la pieza no dice otra. Ids del catálogo. */
  herrajesMueble?: { bisagra?: string; jaladera?: string; acabado?: 'plateado' | 'dorado' | 'negro' };
  /** Accesorios que agrega el carpintero, además de los que cuenta la app. */
  accesorios?: AccesorioProyecto[];
  /** Último armado por columnas aplicado, para volver a editarlo. */
  armado?: import('./columnas').Armado;
  /** Datos de entrega que salen en la ficha técnica. */
  ficha?: FichaEntrega;
  creado: number;
  modificado: number;
}

/** Accesorio agregado a mano: del catálogo o con el nombre que le da tu proveedor. */
export interface AccesorioProyecto {
  id: string;
  catalogoId?: string;
  nombre: string;
  categoria: string;
  cantidad: number;
  unidad: string;
  uso: string;
}

/** Datos de un encargo concreto: para quién es y cómo se entrega. */
export interface FichaEntrega {
  cliente: string;
  folio: string;
  acabado: string;
  notas: string;
}

/**
 * Datos del negocio que firman planos, instructivo y ficha técnica.
 * Son del taller, no de un proyecto: se guardan una vez en el navegador.
 */
export interface Marca {
  negocio: string;
  responsable: string;
  telefono: string;
  correo: string;
  direccion: string;
  sitio: string;
  /** Leyenda al pie de cada hoja, por ejemplo derechos o garantía. */
  pie: string;
  /** Color de las franjas y títulos de los documentos. */
  color: string;
  /** Imagen ya reducida, como data URL PNG o JPEG, con su tamaño en píxeles. */
  logo?: { src: string; w: number; h: number };
}

export type RolParte =
  | 'costado' | 'cubierta' | 'base' | 'division' | 'repisa' | 'respaldo' | 'zoclo' | 'travesano'
  | 'pata' | 'faldon' | 'puerta'
  | 'cajon-frente' | 'cajon-lateral' | 'cajon-contrafrente' | 'cajon-trasera' | 'cajon-fondo';

/** Tablero real, ya con medidas resueltas. Se deriva siempre; nunca se guarda. */
export interface Parte {
  id: string;
  piezaId: string;
  rol: RolParte;
  grupo: 'estructura' | 'frente' | 'cajon';
  nombre: string;
  caja: Caja;
  ejeEspesor: Eje;
  ejeVeta: Eje;
  materialId: string;
  espesor: number;
  cantos: Cara[];
  movil?: boolean;
}

/** Unión entre el extremo de una parte (`a`) y la cara de otra (`b`). */
export interface Contacto {
  a: string;
  b: string;
  /** eje en el que se tocan */
  eje: Eje;
  unionId: string;
  largo: number;
  puntos: Punto3[];
}

export interface Aviso {
  nivel: 'error' | 'aviso' | 'info';
  codigo: string;
  mensaje: string;
  ayuda: string;
  partes: string[];
  piezaId?: string;
}

export interface Modelo {
  partes: Parte[];
  contactos: Contacto[];
  /** largo de corredera elegido por cada cajón */
  correderas: Record<string, number>;
  problemas: Aviso[];
}
