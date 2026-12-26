# Evaluación de la extracción

Generado por `scripts/eval.ts`. Se corre a mano.

## Cómo se midió

- Tres documentos reales de Ingeniería en Sistemas (UTN FRRe): la planificación de Bases de Datos (23 páginas),
  la de Sistemas Operativos (37 páginas, 4,4 MB) y el programa de Análisis Numérico (2 páginas, sin fechas).
- Respuesta correcta: las materias de ejemplo de `src/examples`, cargadas a mano contra cada documento.
- **Eventos con fecha acertados**: eventos del ejemplo con fecha que la lectura devolvió con el mismo tipo y la
  misma fecha.
- **Fechas inventadas**: fechas devueltas que no aparecen en ningún lado del documento
  (`scripts/eval-dates.json` lista todas las que el documento escribe, reuniones de cátedra incluidas). Es la
  falla que más importa: una fecha inventada en la agenda es peor que una fecha que falta.
- **Unidades acertadas**: unidades del ejemplo que la lectura devolvió con el mismo número.

### Gemini Nano (gratis)

Los tres PDF se subieron a la app real (`npm run build && npm start`) en Chrome 156 de escritorio, con la IA de
Chrome ya descargada, en una PC con una RTX 3090. Después se exportaron los datos y se puntuó ese respaldo:

```
npx tsx scripts/eval.ts --backup cursada-respaldo.json --label gemini-nano
```

Tiempos de lectura: Análisis Numérico 30 s, Bases de Datos 70 s, Sistemas Operativos 3 min 47 s (una parte llegó
al límite de 90 s y se reintentó).

Lo que se aprendió probando el modelo, y qué cambió en el lector por eso:

| Problema observado con los PDF reales                                                                   | Qué se hizo                                                                                                                      |
| ------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Con el documento entero, etiquetó las 17 filas del cronograma como clases y no encontró ningún parcial. | Las líneas con fecha se buscan con código, sin IA, y al modelo solo le llegan las que nombran una evaluación, entrega o feriado. |
| Inventó unidades y temas que el texto no tenía.                                                         | Se descarta toda unidad que el texto no nombra ("Unidad 3", "UNIDAD III") y todo tema que no está escrito.                       |
| Con `enum` o `pattern` en el esquema, la generación se trababa minutos.                                 | `kind` y `date` van como texto libre y se normalizan en código.                                                                  |
| Algunas respuestas nunca terminaban.                                                                    | Cada pedido tiene un límite de 90 s y un reintento; una parte que falla no tira lo que leyeron las demás.                        |
| Las tiras de espacios de las tablas del PDF hacían todo más lento (68 s contra 29 s en la misma parte). | Se colapsan los espacios antes de mandar el texto.                                                                               |
| Puso año 2020 a una fecha que el texto escribe sin año.                                                 | Un año no escrito que no es el del cuatrimestre (o el siguiente) vuelve al del cuatrimestre, marcado como supuesto.              |
| Respuestas envueltas en bloques de código markdown.                                                     | Se quitan antes de validar.                                                                                                      |
| Perdía los rangos ("08 al 12/09"): el guard buscaba "08/09" escrito y lo descartaba.                    | El código lee los rangos (`findDateRanges`); una fecha dentro de un rango escrito queda con su primer y último día.              |
| Etiquetaba como "final" los llamados a exámenes finales de toda la facultad.                            | Un título o una línea con "llamado" o "mesa de exámenes" deja el evento como "otro"; la app lo muestra como aviso.               |
| Numeraba mal una lista de unidades bien copiada (10 a 17, "Planificación Anual").                       | Una unidad con número inventado toma el del encabezado bajo el cual están sus temas ("Unidad Temática I").                       |

Rangos de fechas (2026-12-08, segunda medición): antes, la semana de exámenes "08 al 12/09" se perdía. Ahora
vuelve con su primer y último día (mar 08/09 al sáb 12/09) en todas las lecturas que se hicieron después del
cambio.

Mesas de examen y unidades (2026-12-08, tercera medición, seis lecturas de Sistemas Operativos):

- Nano etiquetaba los llamados a exámenes finales como "final", y así aparecían en "Esta semana estudiá esto"
  con cuenta regresiva, como si el estudiante tuviera que rendir. Ahora un título o una línea con "llamado",
  "mesa de exámenes" o "exámenes finales" deja el evento como "otro", y la página principal lo muestra como un
  aviso: suele no haber clases y conviene anotarse unos días antes. Los dos llamados del documento salen bien
  en las cuatro lecturas posteriores al cambio.
- Las unidades habían bajado de 8/8 a 3/8. Había dos causas. El plan escribe "Unidad Temática I", y el guard
  solo reconocía "Unidad I". Además, Nano copiaba bien la lista y los temas, pero numeraba mal: 10 a 17 en una
  lectura, 20 a 26 en otra, todas con el título "Planificación Anual". Ahora una unidad con número inventado
  toma el número y el título del encabezado bajo el cual están escritos sus temas. Resultado: 8/8, con los
  títulos del documento, en las dos lecturas posteriores al arreglo.
- Los eventos con fecha varían mucho entre lecturas del mismo PDF: 11 y 11 de 16 en las dos lecturas
  anteriores, y 8, 7, 6 y 9 en las cuatro de hoy. Los cambios de hoy solo pasan a "otro" un evento que Nano
  etiquetó como "final" y que es un llamado a exámenes. Los que faltan en las lecturas nuevas son otros: el
  2.º parcial en dos lecturas, los coloquios del TPI en las cuatro y varias entregas del laboratorio. La
  tabla de abajo es la última lectura, no la mejor.

Lo que todavía falla: en Bases de Datos se pierde la defensa del trabajo final (comparte la fila con el
recuperatorio). En Sistemas Operativos el resultado cambia de una lectura a otra: se pierden entregas del TPI y
del laboratorio, a veces un parcial, y aparecen eventos de más (por ejemplo, una reunión de cátedra tomada como
recuperatorio). Por eso la app pide revisar las fechas contra el documento.

Lectura de fechas ampliada (2026-12-26): el código ahora también lee "1° de mayo", "3 de setiembre", "11-05-2026" y
"11-may", y ya no toma "Parcial 1 - 11/05" por un rango. Con los tres PDF reales, los pedidos que recibe el modelo son
idénticos a los de antes, texto por texto, así que esta tabla sigue valiendo y no se volvió a correr.

<!-- eval:gemini-nano -->

## gemini-nano

Corrida: 2026-12-08

| Documento           | Eventos con fecha acertados | Fechas inventadas | Unidades acertadas | Tokens (entrada / salida) | Costo estimado |
| ------------------- | --------------------------- | ----------------- | ------------------ | ------------------------- | -------------- |
| Bases de Datos      | 4/5                         | 0                 | 8/8                | 0 / 0                     | gratis         |
| Sistemas Operativos | 9/16                        | 0                 | 8/8                | 0 / 0                     | gratis         |
| Análisis Numérico   | 0/0                         | 0                 | 6/6                | 0 / 0                     | gratis         |

Leído en el navegador: sin tokens facturados, costo cero.
<!-- /eval:gemini-nano -->

### Claude (pago, sin correr)

`scripts/eval.ts --model <id>` mide el camino con clave de API. No se corrió: necesita una clave paga y este
proyecto se hizo sin presupuesto.
