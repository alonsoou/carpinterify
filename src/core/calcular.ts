/** Punto de entrada del motor: de un proyecto salen todos los resultados. */
import type { Aviso, Modelo, Proyecto } from './tipos';
import { resolver } from './resolver';
import { calcularCortes, type Corte } from './cortes';
import { calcularDespiece, type GrupoDespiece } from './despiece';
import { calcularHerrajes, type Herraje } from './herrajes';
import { generarInstructivo, type Paso } from './instructivo';
import { validar } from './validar';

export interface Resultado {
  proyecto: Proyecto;
  modelo: Modelo;
  cortes: Corte[];
  despiece: GrupoDespiece[];
  herrajes: Herraje[];
  pasos: Paso[];
  avisos: Aviso[];
}

export function calcular(proyecto: Proyecto): Resultado {
  const modelo = resolver(proyecto);
  const cortes = calcularCortes(modelo.partes, proyecto);
  const despiece = calcularDespiece(cortes, proyecto);
  return {
    proyecto, modelo, cortes, despiece,
    herrajes: calcularHerrajes(modelo, cortes, proyecto),
    pasos: generarInstructivo(modelo, cortes, proyecto),
    avisos: validar(proyecto, modelo, despiece),
  };
}
