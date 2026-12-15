# Arquitectura y modelo de datos

## Idea central

Solo se guarda lo que el carpintero **decide**. Todo lo demás se **calcula** cada vez. Por eso el plano, la lista de cortes y el 3D siempre coinciden con el diseño.

```
Proyecto (se guarda)
   │  resolver()
   ▼
Partes + Contactos  ──►  cortes ──► despiece en hojas
   │                        │
   ├──► validación          ├──► herrajes
   └──► instructivo ◄───────┘
   │
   ▼
Hojas (primitivas en mm de papel) ──► pantalla (SVG) y PDF
```

## Capas

| Carpeta | Responsabilidad | Depende de |
|---|---|---|
| `src/core` | Geometría, reglas, uniones, validación, cortes, hojas, herrajes, instructivo | Nada: TypeScript puro |
| `src/planos` | Proyecciones, cotas, composición de hojas, PDF | `core` |
| `src/estado` | Guardado local, historial, descargas | `core` |
| `src/ui` | Editor, 3D, paneles | Todas |

## Tecnologías

- **TypeScript y Vite:** tipos para no mezclar medidas, arranque inmediato, sin servidor propio.
- **React:** paneles y formularios. **SVG** para el editor 2D, porque las piezas son nítidas a cualquier zoom.
- **Three.js:** vista 3D. Se descarga solo cuando se usa.
- **jsPDF:** PDF vectorial a escala.
- **Vitest:** pruebas del motor y de los documentos.

## Modelo de datos

Definido en `src/core/tipos.ts`. Todo se guarda en milímetros; la unidad solo cambia cómo se muestra.

- **Proyecto:** nombre, medidas generales, unidad, papel, unión principal, `reglas`, `materiales`, `uniones`, `piezas`.
- **Pieza:** lo que se coloca. Guarda tipo, material, espesor, `ancla` (en qué hueco se soltó) y `fijo` (medidas escritas a mano). Lo que no está en `fijo` es automático.
- **Parte** (calculada): un tablero real con su caja `x, y, z, w, h, d`, veta y cantos. Un cajón es una pieza y seis partes.
- **Contacto** (calculado): qué extremo toca qué cara, con qué unión y en qué puntos.
- **Material, Unión, Reglas:** se copian a cada proyecto, para que cambiar el taller no altere muebles ya diseñados.

Ejes: X de izquierda a derecha, Y desde el piso, Z de atrás hacia el frente.

## Orden de cálculo

1. Marco: costados, cubierta, base, zoclo, patas.
2. Divisiones, repisas fijas y travesaños, en el orden en que se agregaron. Cada uno ocupa el hueco que encuentra.
3. Repisas móviles.
4. Respaldo.
5. Puertas y cajones, repartidos por hueco.
6. Uniones; las embutidas alargan la pieza que entra.

### Ejemplo: buró de 500 × 600 × 400 con tablero de 16 y respaldo de 3

| Pieza | Cálculo | Resultado |
|---|---|---|
| Alto de costado | 600 − 16 de cubierta | 584 |
| Fondo de costado | 400 − 16 de frente − 3 de respaldo | 381 |
| Ancho de base | 500 − 2 × 16 | 468 |
| Ancho del frente | 500 − 2 × 2 de holgura | 496 |
| Ancho de caja | 468 − 2 × 13 de corredera | 442 |
| Corredera | la mayor que cabe en 381 − 10 | 350 |

Estas cifras están verificadas en `tests/motor.test.ts`.

## Cómo ampliarlo

- **Regla nueva:** agrégala a `Reglas`, a `REGLAS_INICIALES` y a `GRUPOS_REGLAS`; el diálogo y la hoja de criterios la muestran solos.
- **Unión nueva:** agrégala a `UNIONES_INICIALES`.
- **Mueble nuevo:** agrégalo a `PLANTILLAS`; las pruebas lo revisan automáticamente.
- **Servidor y cuentas:** basta reemplazar las funciones de `src/estado/almacen.ts`.
