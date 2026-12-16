/**
 * Catálogo de accesorios y herrajes. Son nombres y medidas comunes en el
 * mercado, como punto de partida: cada carpintero elige los que usa y puede
 * agregar los suyos con el nombre que le da su proveedor.
 */
import type { Caja, Parte, Pieza, Proyecto } from './tipos';

export type Categoria =
  | 'bisagras' | 'jaladeras' | 'correderas' | 'tornillos' | 'tuercas' | 'rondanas'
  | 'anclaje' | 'soportes' | 'patas' | 'cierres' | 'otros';

export const CATEGORIAS: { id: Categoria; nombre: string }[] = [
  { id: 'bisagras', nombre: 'Bisagras' },
  { id: 'jaladeras', nombre: 'Jaladeras' },
  { id: 'correderas', nombre: 'Correderas' },
  { id: 'tornillos', nombre: 'Tornillos y pijas' },
  { id: 'tuercas', nombre: 'Tuercas' },
  { id: 'rondanas', nombre: 'Rondanas' },
  { id: 'anclaje', nombre: 'Taquetes y anclas' },
  { id: 'soportes', nombre: 'Soportes y escuadras' },
  { id: 'patas', nombre: 'Patas y ruedas' },
  { id: 'cierres', nombre: 'Cierres y seguridad' },
  { id: 'otros', nombre: 'Otros' },
];

/** Cómo se dibuja una jaladera sobre el frente. Medidas en mm. */
export type Forma =
  | { tipo: 'barra'; largo: number }
  | { tipo: 'perilla'; diametro: number }
  | { tipo: 'concha'; largo: number }
  | { tipo: 'embutida' };

export interface Accesorio {
  id: string;
  nombre: string;
  categoria: Categoria;
  unidad: string;
  /** Solo jaladeras. */
  forma?: Forma;
  detalle?: string;
}

const a = (categoria: Categoria, id: string, nombre: string, detalle?: string, unidad = 'pza', forma?: Forma): Accesorio => ({ id, nombre, categoria, unidad, detalle, forma });

export const CATALOGO: Accesorio[] = [
  // Bisagras
  a('bisagras', 'bis-recta', 'Bisagra de cazoleta 35 mm, recta', 'Puerta sobrepuesta que tapa todo el costado'),
  a('bisagras', 'bis-codo', 'Bisagra de cazoleta 35 mm, codo', 'Dos puertas que comparten un costado o división'),
  a('bisagras', 'bis-supercodo', 'Bisagra de cazoleta 35 mm, súper codo', 'Puerta embutida entre los costados'),
  a('bisagras', 'bis-recta-suave', 'Bisagra de cazoleta 35 mm, recta con cierre suave'),
  a('bisagras', 'bis-codo-suave', 'Bisagra de cazoleta 35 mm, codo con cierre suave'),
  a('bisagras', 'bis-165', 'Bisagra de cazoleta 35 mm, apertura 165°', 'Para esquineros y puertas que abren de más'),
  a('bisagras', 'bis-libro-2', 'Bisagra de libro 2"', 'Para madera maciza; se embute'),
  a('bisagras', 'bis-libro-3', 'Bisagra de libro 3"'),
  a('bisagras', 'bis-piano', 'Bisagra de piano', 'Se vende por metro', 'm'),
  a('bisagras', 'bis-abatible', 'Bisagra para tapa abatible'),
  // Jaladeras
  a('jaladeras', 'jal-barra-96', 'Jaladera de barra, 96 mm entre centros', undefined, 'pza', { tipo: 'barra', largo: 96 }),
  a('jaladeras', 'jal-barra-128', 'Jaladera de barra, 128 mm entre centros', undefined, 'pza', { tipo: 'barra', largo: 128 }),
  a('jaladeras', 'jal-barra-160', 'Jaladera de barra, 160 mm entre centros', undefined, 'pza', { tipo: 'barra', largo: 160 }),
  a('jaladeras', 'jal-barra-192', 'Jaladera de barra, 192 mm entre centros', undefined, 'pza', { tipo: 'barra', largo: 192 }),
  a('jaladeras', 'jal-barra-320', 'Jaladera de barra, 320 mm entre centros', 'Para clósets y puertas altas', 'pza', { tipo: 'barra', largo: 320 }),
  a('jaladeras', 'jal-perilla', 'Perilla o botón de 30 mm', 'Un solo tornillo', 'pza', { tipo: 'perilla', diametro: 30 }),
  a('jaladeras', 'jal-concha', 'Jaladera de concha, 96 mm', 'Para cajones de estilo clásico', 'pza', { tipo: 'concha', largo: 96 }),
  a('jaladeras', 'jal-embutida', 'Jaladera embutida', 'Se cajea en el frente; no sobresale', 'pza', { tipo: 'embutida' }),
  a('jaladeras', 'jal-push', 'Botón de empuje (push open)', 'Abre al presionar; sin jaladera visible'),
  a('jaladeras', 'jal-perfil-gola', 'Perfil gola de aluminio', 'Se vende por metro', 'm'),
  // Correderas
  a('correderas', 'cor-telescopica', 'Par de correderas telescópicas de extensión total', 'Indica el largo al comprar', 'par'),
  a('correderas', 'cor-suave', 'Par de correderas telescópicas con cierre suave', undefined, 'par'),
  a('correderas', 'cor-rodillo', 'Par de correderas de rodillo', 'Económicas; extensión parcial', 'par'),
  a('correderas', 'cor-oculta', 'Par de correderas ocultas de cierre suave', 'Van bajo el cajón', 'par'),
  a('correderas', 'cor-teclado', 'Par de correderas para teclado', undefined, 'par'),
  // Tornillos y pijas
  a('tornillos', 'tor-madera-4x50', 'Tornillo para madera 4 × 50 mm'),
  a('tornillos', 'tor-madera-4x40', 'Tornillo para madera 4 × 40 mm'),
  a('tornillos', 'tor-madera-4x30', 'Tornillo para madera 4 × 30 mm'),
  a('tornillos', 'tor-madera-35x16', 'Tornillo para madera 3.5 × 16 mm'),
  a('tornillos', 'tor-confirmat', 'Tornillo confirmat 7 × 50 mm'),
  a('tornillos', 'tor-maquina-14', 'Tornillo de máquina 1/4" × 2"', 'Se usa con tuerca y rondana'),
  a('tornillos', 'tor-m6x40', 'Tornillo M6 × 40 mm, cabeza plana'),
  a('tornillos', 'tor-m6x60', 'Tornillo M6 × 60 mm, cabeza plana'),
  a('tornillos', 'tor-coche-516', 'Tornillo de coche 5/16" × 3"', 'Para patas y bastidores de madera maciza'),
  a('tornillos', 'tor-pija-8x112', 'Pija 8 × 1 1/2"', 'Con taquete, para fijar a muro'),
  a('tornillos', 'tor-pija-10x2', 'Pija 10 × 2"'),
  a('tornillos', 'tor-tirafondo', 'Pija tirafondo 1/4" × 2 1/2"', 'Para cargas pesadas a muro'),
  a('tornillos', 'tor-union', 'Tornillo de unión de muebles (hembra y macho)', 'Une dos módulos por los costados'),
  // Tuercas
  a('tuercas', 'tue-hex-14', 'Tuerca hexagonal 1/4"'),
  a('tuercas', 'tue-hex-516', 'Tuerca hexagonal 5/16"'),
  a('tuercas', 'tue-m6', 'Tuerca hexagonal M6'),
  a('tuercas', 'tue-inserto-m6', 'Tuerca de inserto M6', 'Se atornilla en la madera para recibir un tornillo M6'),
  a('tuercas', 'tue-inserto-14', 'Tuerca de inserto 1/4"'),
  a('tuercas', 'tue-garra-14', 'Tuerca de garras 1/4"', 'Se clava por detrás'),
  a('tuercas', 'tue-mariposa-14', 'Tuerca de mariposa 1/4"', 'Se aprieta a mano'),
  a('tuercas', 'tue-ciega-m6', 'Tuerca ciega M6', 'Tapa la punta del tornillo'),
  a('tuercas', 'tue-seguridad-14', 'Tuerca de seguridad 1/4"', 'Con nylon; no se afloja'),
  // Rondanas
  a('rondanas', 'ron-plana-14', 'Rondana plana 1/4"'),
  a('rondanas', 'ron-plana-516', 'Rondana plana 5/16"'),
  a('rondanas', 'ron-plana-m6', 'Rondana plana M6'),
  a('rondanas', 'ron-presion-14', 'Rondana de presión 1/4"'),
  a('rondanas', 'ron-presion-m6', 'Rondana de presión M6'),
  a('rondanas', 'ron-ancha-14', 'Rondana ancha (de carrocero) 1/4"', 'Reparte la presión en tablero'),
  // Taquetes y anclas
  a('anclaje', 'taq-14', 'Taquete de plástico 1/4"'),
  a('anclaje', 'taq-516', 'Taquete de plástico 5/16"'),
  a('anclaje', 'taq-tablaroca', 'Ancla para tablaroca'),
  a('anclaje', 'taq-expansion', 'Ancla de expansión 1/4"', 'Para concreto'),
  a('anclaje', 'taq-antivuelco', 'Kit antivuelco para mueble', 'Fija muebles altos al muro', 'juego'),
  // Soportes y escuadras
  a('soportes', 'sop-repisa', 'Soporte para repisa (pijita)'),
  a('soportes', 'sop-repisa-vidrio', 'Soporte para repisa de vidrio'),
  a('soportes', 'sop-escuadra-1', 'Escuadra metálica 1"'),
  a('soportes', 'sop-escuadra-2', 'Escuadra metálica 2"'),
  a('soportes', 'sop-placa-t', 'Placa de unión en T'),
  a('soportes', 'sop-mensula', 'Ménsula para repisa'),
  a('soportes', 'sop-colgador', 'Colgador de mueble alto', 'Ajustable; se usa con riel'),
  a('soportes', 'sop-riel', 'Riel para colgador', 'Se vende por metro', 'm'),
  a('soportes', 'sop-tubo', 'Tubo de clóset ovalado', 'Se vende por metro', 'm'),
  a('soportes', 'sop-soporte-tubo', 'Soporte para tubo de clóset', 'Va uno en cada extremo'),
  a('soportes', 'sop-piston', 'Pistón a gas para puerta abatible'),
  a('soportes', 'sop-compas', 'Compás para tapa abatible'),
  // Patas y ruedas
  a('patas', 'pat-niveladora', 'Pata niveladora'),
  a('patas', 'pat-plastica-10', 'Pata de plástico para cocina, 10 cm'),
  a('patas', 'pat-metal-10', 'Pata metálica 10 cm'),
  a('patas', 'pat-rodaja', 'Rodaja giratoria 2"'),
  a('patas', 'pat-rodaja-freno', 'Rodaja giratoria 2" con freno'),
  a('patas', 'pat-regaton', 'Regatón o deslizador de fieltro'),
  // Cierres y seguridad
  a('cierres', 'cie-iman', 'Cierre magnético (imán)'),
  a('cierres', 'cie-catarina', 'Cierre de bola (catarina)'),
  a('cierres', 'cie-cerradura', 'Cerradura para cajón o puerta'),
  a('cierres', 'cie-tope', 'Tope de goma para puerta'),
  a('cierres', 'cie-amortiguador', 'Amortiguador de cierre suave'),
  a('cierres', 'cie-pasador', 'Pasador o pestillo'),
  a('cierres', 'cie-seguro-ninos', 'Seguro para niños'),
  // Otros
  a('otros', 'otr-tarugo-8', 'Tarugo de madera 8 × 30 mm'),
  a('otros', 'otr-minifix', 'Minifix (excéntrica con perno)', undefined, 'juego'),
  a('otros', 'otr-tapon', 'Tapón cubre tornillo'),
  a('otros', 'otr-clavo-1', 'Clavo sin cabeza 1"'),
  a('otros', 'otr-grapa', 'Grapa para respaldo'),
  a('otros', 'otr-pegamento', 'Pegamento para madera', undefined, 'envase'),
  a('otros', 'otr-silicon', 'Silicón transparente', undefined, 'tubo'),
  a('otros', 'otr-pasacables', 'Pasacables de 60 mm'),
  a('otros', 'otr-rejilla', 'Rejilla de ventilación'),
  a('otros', 'otr-luz-led', 'Tira de luz LED', 'Se vende por metro', 'm'),
  a('otros', 'otr-espejo', 'Espejo', 'Indica la medida al comprar'),
];

export const BISAGRAS = CATALOGO.filter((x) => x.categoria === 'bisagras' && x.unidad === 'pza');
export const JALADERAS = CATALOGO.filter((x) => x.categoria === 'jaladeras' && x.unidad === 'pza');

/** Lo que usa un mueble nuevo mientras nadie elija otra cosa. */
export const BISAGRA_INICIAL = 'bis-recta';
export const JALADERA_INICIAL = 'jal-barra-128';
export const SIN_JALADERA = 'ninguna';

export const accesorio = (id?: string) => CATALOGO.find((x) => x.id === id);

export function bisagraDe(p: Proyecto, q?: Pieza): Accesorio {
  return accesorio(q?.bisagra) ?? accesorio(p.herrajesMueble?.bisagra) ?? accesorio(BISAGRA_INICIAL)!;
}

/** null si la pieza va sin jaladera. */
export function jaladeraDe(p: Proyecto, q?: Pieza): Accesorio | null {
  const id = q?.jaladera || p.herrajesMueble?.jaladera || JALADERA_INICIAL;
  if (id === SIN_JALADERA) return null;
  return accesorio(id) ?? accesorio(JALADERA_INICIAL)!;
}

/** Busca la categoría de un herraje por su nombre, también de los que cuenta la app sola. */
export function categoriaDe(nombre: string): Categoria {
  const c = CATALOGO.find((x) => x.nombre === nombre)?.categoria;
  if (c) return c;
  const n = nombre.toLowerCase();
  if (/^(tornillo|pija)/.test(n)) return 'tornillos';
  if (/bisagra/.test(n)) return 'bisagras';
  if (/jaladera|perilla|tirador/.test(n)) return 'jaladeras';
  if (/corredera/.test(n)) return 'correderas';
  if (/tuerca/.test(n)) return 'tuercas';
  if (/rondana|arandela/.test(n)) return 'rondanas';
  if (/taquete|ancla/.test(n)) return 'anclaje';
  if (/tornillo|pija|confirmat/.test(n)) return 'tornillos';
  if (/soporte|escuadra|ménsula/.test(n)) return 'soportes';
  if (/pata|rodaja|rueda/.test(n)) return 'patas';
  return 'otros';
}

export type Acabado = 'plateado' | 'dorado' | 'negro';

/** Colores para dibujar el metal: relleno claro, orilla y tono para la vista 3D. */
export const ACABADOS: Record<Acabado, { nombre: string; claro: string; medio: string; oscuro: string }> = {
  plateado: { nombre: 'Plateado', claro: '#e4e8ea', medio: '#b3bbbf', oscuro: '#5f686c' },
  dorado: { nombre: 'Dorado', claro: '#f3dc96', medio: '#d1a640', oscuro: '#7a5a12' },
  negro: { nombre: 'Negro mate', claro: '#5a6064', medio: '#33383b', oscuro: '#111416' },
};
export const acabadoDe = (p: Proyecto) => ACABADOS[p.herrajesMueble?.acabado ?? 'plateado'] ?? ACABADOS.plateado;

export interface JaladeraDibujo { piezaId: string; parteId: string; caja: Caja; forma: Forma['tipo'] }

/**
 * Dónde va cada jaladera, para dibujarla. En puertas va del lado que abre,
 * a una altura cómoda; en cajones, centrada. Sobresale del frente.
 */
export function ubicarJaladeras(partes: Parte[], p: Proyecto): JaladeraDibujo[] {
  const r: JaladeraDibujo[] = [];
  for (const a of partes) {
    if (a.rol !== 'puerta' && a.rol !== 'cajon-frente') continue;
    const q = p.piezas.find((x) => x.id === a.piezaId);
    const f = jaladeraDe(p, q)?.forma;
    if (!f || f.tipo === 'embutida') continue;
    const c = a.caja;
    const puerta = a.rol === 'puerta';
    // Largo visible, grueso y cuánto sobresale.
    let largo = f.tipo === 'barra' ? f.largo + 24 : f.tipo === 'concha' ? f.largo : f.diametro;
    const grueso = f.tipo === 'barra' ? 12 : f.tipo === 'concha' ? 30 : f.diametro;
    const sale = f.tipo === 'concha' ? 14 : 26;
    const cabe = (puerta && f.tipo === 'barra' ? c.h : c.w) - 30;
    if (cabe < 20) continue;
    largo = Math.min(largo, cabe);
    const vertical = puerta && f.tipo === 'barra';
    const w = vertical ? grueso : f.tipo === 'perilla' ? grueso : largo;
    const h = vertical ? largo : grueso;
    let cx: number;
    let cy: number;
    if (puerta) {
      const derecha = q?.hojas === 2 ? a.id.endsWith(':izq') : q?.abre !== 'der';
      const margen = Math.min(45, c.w / 4);
      cx = derecha ? c.x + c.w - margen : c.x + margen;
      const arriba = c.y + c.h;
      // Mueble bajo: cerca del borde de arriba. Mueble alto colgado: cerca del de abajo. Si no, a la altura de la mano.
      cy = arriba <= 1100 ? arriba - 60 - h / 2 : c.y >= 1100 ? c.y + 60 + h / 2 : 1000;
      cy = Math.min(arriba - 15 - h / 2, Math.max(c.y + 15 + h / 2, cy));
    } else {
      cx = c.x + c.w / 2;
      cy = c.h > 260 ? c.y + c.h - 70 : c.y + c.h / 2;
    }
    r.push({ piezaId: a.piezaId, parteId: a.id, forma: f.tipo, caja: { x: cx - w / 2, y: cy - h / 2, z: c.z + c.d, w, h, d: sale } });
  }
  return r;
}
