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

Lo que se aprendió probando el modelo, y qué cambió en `src/lib/onDevice.ts` por eso:

| Problema observado con los PDF reales                                                                   | Qué se hizo                                                                                                                      |
| ------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Con el documento entero, etiquetó las 17 filas del cronograma como clases y no encontró ningún parcial. | Las líneas con fecha se buscan con código, sin IA, y al modelo solo le llegan las que nombran una evaluación, entrega o feriado. |
| Inventó unidades y temas que el texto no tenía.                                                         | Se descarta toda unidad que el texto no nombra ("Unidad 3", "UNIDAD III") y todo tema que no está escrito.                       |
| Con `enum` o `pattern` en el esquema, la generación se trababa minutos.                                 | `kind` y `date` van como texto libre y se normalizan en código.                                                                  |
| Algunas respuestas nunca terminaban.                                                                    | Cada pedido tiene un límite de 90 s y un reintento; una parte que falla no tira lo que leyeron las demás.                        |
| Las tiras de espacios de las tablas del PDF hacían todo más lento (68 s contra 29 s en la misma parte). | Se colapsan los espacios antes de mandar el texto.                                                                               |
| Puso año 2020 a una fecha que el texto escribe sin año.                                                 | Un año no escrito que no es el del cuatrimestre (o el siguiente) vuelve al del cuatrimestre, marcado como supuesto.              |
| Respuestas envueltas en bloques de código markdown.                                                     | Se quitan antes de validar.                                                                                                      |

Lo que todavía falla: en Bases de Datos se pierde la defensa del trabajo final (comparte la fila con el
recuperatorio); en Sistemas Operativos se pierden los exámenes finales (escritos como rango, "08 al 12/09") y
algunas entregas del TPI, y aparecen eventos de más (por ejemplo, una reunión de cátedra tomada como
recuperatorio). Por eso la app pide revisar las fechas contra el documento.

<!-- eval:gemini-nano -->

## gemini-nano

Corrida: 2026-12-08

| Documento           | Eventos con fecha acertados | Fechas inventadas | Unidades acertadas | Tokens (entrada / salida) | Costo estimado |
| ------------------- | --------------------------- | ----------------- | ------------------ | ------------------------- | -------------- |
| Bases de Datos      | 4/5                         | 0                 | 8/8                | 0 / 0                     | gratis         |
| Sistemas Operativos | 11/16                       | 0                 | 8/8                | 0 / 0                     | gratis         |
| Análisis Numérico   | 0/0                         | 0                 | 6/6                | 0 / 0                     | gratis         |

Leído en el navegador: sin tokens facturados, costo cero.
<!-- /eval:gemini-nano -->

### Claude (pago, sin correr)

`scripts/eval.ts --model <id>` mide el camino con clave de API. No se corrió: necesita una clave paga y este
proyecto se hizo sin presupuesto.
