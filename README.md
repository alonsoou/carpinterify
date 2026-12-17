# Escuadra

Aplicación web para carpinteros: diseña el mueble arrastrando piezas y obtén planos acotados, lista de cortes, acomodo en hojas, herrajes e instructivo de armado.

La arquitectura y el modelo de datos están en [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md).

## Úsala en línea

<https://alonsoou.github.io/carpinterify/>

Cada cambio que llega a `main` corre las pruebas y, si pasan, se publica solo (ver `.github/workflows/publicar.yml`). Los proyectos se guardan en el navegador de cada dispositivo; usa “Guardar archivo” para respaldarlos.

## Ejecutarla en tu equipo (opcional)

Necesitas Node.js 22 o más reciente. En Windows, si PowerShell bloquea `npm`, usa `npm.cmd`.

```powershell
npm install
```

```powershell
npm run dev
```

Abre <http://localhost:5180>. La primera vez aparece un **Buró de ejemplo** de 500 × 600 × 400 mm.

Otros comandos: `npm test` (pruebas), `npm run build` (versión para publicar en `dist/`).

Para abrirla desde una tableta en la misma red: `npm run dev -- --host` y usa la dirección que aparece. Los proyectos se guardan en cada dispositivo por separado.

## Recorrido rápido con el buró

1. En “Empieza un mueble” elige **Desde cero** y escribe 500, 600 y 400.
2. Arrastra dos costados, cubierta, base, respaldo y un cajón. Tocar la pieza también la agrega.
3. Toca el cajón y cambia su alto, material o corredera. Una medida dice “auto” mientras la calcula la app; al escribirla queda fija, y “Soltar” la regresa a automática.
4. Revisa la franja inferior: avisa si algo choca o no cabe.
5. Abre **Cortes y herrajes** y **Planos y armado**; descarga PDF o CSV.
6. En **Planos y armado**, usa **Datos de entrega** para anotar cliente, folio, acabado y notas. Salen en la ficha técnica y en el cajetín de cada hoja.

Medidas: cada campo tiene flechitas para subir o bajar (dejándolas presionadas avanzan solas). Con el campo activo, o con el puntero sobre las flechitas, también funciona la rueda del ratón. `Mayús` avanza de 10 en 10. Una ráfaga de cambios se deshace en un solo paso.

Atajos: flechas mueven la pieza elegida, `Supr` la quita, `Ctrl+D` duplica, `Ctrl+Z` y `Ctrl+Y` deshacen y rehacen.

## Qué está listo

- 9 puntos de partida: buró, cajonera, cajonera doble, mesa, escritorio, clóset, mueble de cocina, librero y desde cero.
- 12 tipos de pieza con arrastrar y soltar (mouse o dedo), cuadrícula, zoom y vistas de frente, lado, arriba y 3D.
- Medidas automáticas según espesores, holguras y forma de construcción.
- Validación: choques, medidas imposibles, piezas fuera de medida, sueltas o que no caben en la hoja, y correderas que no entran.
- 6 uniones: tornillo, tarugo, minifix, confirmat, a tope y embutida. La embutida alarga las piezas.
- Planos con cotas, despiezado, barrenos por pieza, tableros con kerf y refilado, instructivo ilustrado y hoja de criterios.
- PDF vectorial, CSV de cortes y de herrajes, impresión y archivo de respaldo del proyecto.
- Milímetros, centímetros y pulgadas en fracciones. Materiales, espesores, hojas y reglas editables.
- Autoguardado, duplicar proyectos, deshacer y rehacer.
- **Accesorios y herrajes**: catálogo de unos 90 accesorios (bisagras, jaladeras, correderas, tornillos y pijas, tuercas, rondanas, taquetes, soportes, patas y ruedas, cierres y más), con buscador y categorías. Se elige la bisagra y la jaladera del mueble, o una distinta por puerta o cajón, y se agregan a mano los que la app no cuenta sola, incluidos los propios con el nombre de tu proveedor. Las jaladeras se dibujan en plateado, dorado o negro mate en el diseño, la vista 3D (se mueven al abrir puertas y cajones), los planos y la ficha técnica. La lista de herrajes sale agrupada por tipo en pantalla, PDF y CSV.
- **Armado por columnas** (botón “Armar por columnas” en el diseño): el mueble se divide en columnas y cada columna en filas de cajón, puerta o espacio abierto con repisas. Anchos y altos automáticos o fijos, 6 armados rápidos y vista previa. Por ejemplo, dos cajones a la izquierda y uno alto a la derecha.
- **Interfaz compacta** con ratón; en pantallas táctiles los botones conservan su tamaño grande.
- **Ajustes del negocio** (botón “Tu negocio” en el inicio): logo, nombre, responsable, teléfono, correo, sitio, dirección, color de acento y leyenda al pie. Se guardan en este navegador y firman todos los documentos.
- **Ficha técnica** como primera hoja del PDF: logo, datos de contacto, vista 3D, medidas, materiales, tableros, herrajes, cliente, acabado y notas.
- Cajetín profesional en cada hoja: quién elaboró (con logo), proyecto y cliente, contenido, escala, unidades, número de hoja, folio y fecha.

## Valores iniciales

No son normas. Son puntos de partida editables en **Holguras y reglas** y **Materiales**, y cada PDF termina con una hoja que dice cuáles se usaron.

| Valor | Inicial | Para qué sirve | Confírmalo con |
|---|---|---|---|
| Holgura de corredera por lado | 13 mm | Espacio entre cajón y mueble | Ficha de tu corredera |
| Holgura en orilla de frentes | 2 mm | Que no rocen al abrir | Tu forma de ajustar |
| Separación entre frentes | 3 mm | Hueco entre puertas o cajones | Tu gusto y bisagras |
| Holgura detrás de la corredera | 10 mm | Que el cajón cierre por completo | Ficha de tu corredera |
| Kerf | 3 mm | Lo que se come el disco | Midiendo un corte |
| Refilado | 10 mm por lado | Orilla dañada de la hoja | Estado de tus hojas |
| Hoja | 2440 × 1220 mm | Acomodo de cortes | Tu proveedor |
| Claro máximo de repisa | 800 mm | Solo genera un aviso | Material y carga |
| Bisagras | 2 hasta 900 mm, 3 hasta 1600, 4 hasta 2000 | Cantidad | Peso de la puerta |

“Usar en proyectos nuevos” guarda tus valores como los de tu taller.

## Limitaciones de esta versión

- **Solo piezas rectas.** No hay cortes en ángulo, curvas, ingletes ni recortes en la pieza.
- **Las puertas cubren un solo hueco.** Una puerta no puede abarcar dos huecos separados por una división o repisa fija.
- **Barrenos de herraje.** Los planos ubican los centros de las uniones entre tableros. No incluyen cazoletas de bisagra, correderas, jaladeras ni los excéntricos del minifix: dependen de la marca y se marcan con su plantilla.
- **Peso y resistencia no se calculan.** El aviso de pandeo solo compara el largo contra el límite que configuras.
- **El acomodo en hojas es una buena solución, no la óptima garantizada.** Usa cortes de lado a lado y no aprovecha sobrantes de otros proyectos.
- **Madera maciza:** aparece en la lista de cortes, sin acomodo en tablas.
- **Pulgadas:** se redondean a 1/32 al mostrarse. El cálculo interno conserva la medida exacta.
- **Guardado local.** Los proyectos viven en el navegador; borrar sus datos los elimina. Usa “Guardar archivo” como respaldo. Todavía no hay cuentas ni sincronización.
- **Accesorios:** la app cuenta sola bisagras, jaladeras, correderas, tornillos de unión, soportes de repisa, cubrecanto y pegamento; lo demás (patas, tuercas, rondanas, taquetes...) se agrega a mano con su cantidad. Los barrenos de jaladera no se acotan.
- **Logo y datos del negocio:** se guardan en el navegador, no dentro del archivo del proyecto. En otro equipo hay que capturarlos de nuevo. El logo se reduce a 640 px por lado; en el PDF se ve nítido a tamaño de cajetín y de encabezado.
- **Armado por columnas:** las columnas van de arriba abajo completas; no hay filas que crucen varias columnas. Al aplicarlo se reemplazan las divisiones, repisas, puertas y cajones (se puede deshacer).
- **Uniones:** el nombre del herraje es editable; agregar un tipo de unión nuevo todavía requiere editar `src/core/valores.ts`.

Antes de cortar un mueble real, verifica una pieza de muestra con tus herrajes.
