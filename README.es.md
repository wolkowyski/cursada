<div align="center">

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/img/logo-dark.svg"><img src="docs/img/logo-light.svg" alt="Cursada, resaltada como una palabra en un cuaderno, al lado de una etiqueta que cuenta los días que faltan" width="400"></picture>

# Cursada

**Lee el programa de cada materia y te dice qué estudiar esta semana.**

Para estudiantes universitarios de Argentina. Gratis, sin cuenta y sin clave: la IA que trae Chrome lee el PDF en tu propia computadora.<br><b><a href="https://cursada-wolkowyski.vercel.app">Abrila en el navegador</a></b> y apretá «Probar con materias de ejemplo».

<a href="#en-windows"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/img/es/download-windows-dark.svg"><img src="docs/img/es/download-windows-light.svg" alt="Instalar en Windows" height="46"></picture></a>
<a href="#en-linux-y-macos"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/img/es/download-linux-dark.svg"><img src="docs/img/es/download-linux-light.svg" alt="Instalar en Linux" height="46"></picture></a>

<a href="https://cursada-wolkowyski.vercel.app"><img src="https://img.shields.io/badge/abrir-vercel.app-6B4FD8?style=flat-square" alt="abrir: vercel.app"></a>
<a href="https://github.com/wolkowyski/cursada/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/wolkowyski/cursada/ci.yml?branch=main&style=flat-square&label=pruebas" alt="CI"></a>
<a href="LICENSE"><img src="https://img.shields.io/badge/licencia-MIT-6e7681?style=flat-square" alt="licencia: MIT"></a>

<img src="https://img.shields.io/badge/Next.js%2016-000000?style=flat-square&logo=nextdotjs&logoColor=white" alt="Next.js 16">
<img src="https://img.shields.io/badge/React%2019-087EA4?style=flat-square&logo=react&logoColor=white" alt="React 19">
<img src="https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript">
<img src="https://img.shields.io/badge/Tailwind%20CSS-0E7490?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS">
<img src="https://img.shields.io/badge/Gemini%20Nano-6B4FD8?style=flat-square&logo=googlegemini&logoColor=white" alt="Gemini Nano">
<img src="https://img.shields.io/badge/Zod-3E67B1?style=flat-square&logo=zod&logoColor=white" alt="Zod">
<img src="https://img.shields.io/badge/Vitest-5B7F00?style=flat-square&logo=vitest&logoColor=white" alt="Vitest">
<img src="https://img.shields.io/badge/Playwright-2E7D32?style=flat-square" alt="Playwright">

[English](README.md) · **Español**

[El problema](#-el-problema) &nbsp;·&nbsp;
[Qué hace](#-qué-hace) &nbsp;·&nbsp;
[Instalación](#-instalación) &nbsp;·&nbsp;
[Funciones](#-funciones) &nbsp;·&nbsp;
[Cómo funciona](#-cómo-funciona) &nbsp;·&nbsp;
[Límites](#-límites) &nbsp;·&nbsp;
[Preguntas](#-preguntas)

<picture>
  <source media="(max-width: 600px)" srcset="docs/img/read-phone.webp">
  <img src="docs/img/read.webp" alt="Un estudiante agrega Física I, sube su planificación y la IA de Chrome la lee en dos partes. La materia se llena de fechas, y la página principal dice que el primer parcial es en 7 días y que entran las unidades 1 y 2" width="100%">
</picture>

<sub>Un programa inventado, leído por el modelo real. La respuesta tardó 28 segundos y acá la espera está recortada.</sub>

</div>

## <picture><source media="(prefers-color-scheme: dark)" srcset="docs/img/icons/problem-dark.svg"><img src="docs/img/icons/problem-light.svg" alt="" width="26" align="absmiddle"></picture> El problema

| <picture><source media="(prefers-color-scheme: dark)" srcset="docs/img/icons/notes-dark.svg"><img src="docs/img/icons/notes-light.svg" alt="" width="36" align="absmiddle"></picture><br>Cada cátedra, a su manera | <picture><source media="(prefers-color-scheme: dark)" srcset="docs/img/icons/activity-dark.svg"><img src="docs/img/icons/activity-light.svg" alt="" width="36" align="absmiddle"></picture><br>Con la fecha no alcanza | <picture><source media="(prefers-color-scheme: dark)" srcset="docs/img/icons/branch-dark.svg"><img src="docs/img/icons/branch-light.svg" alt="" width="36" align="absmiddle"></picture><br>Las fechas cambian |
| :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------: | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------: | :-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------: |
|                                                     Una publica una planificación en PDF de 23 páginas, otra un programa sin fechas, otra una foto en el foro.                                                     |                                                            Saber que hay parcial el 11 no dice qué unidades entran, y eso está en otra parte del documento.                                                            |                                                          El foro mueve un parcial y el PDF sigue con el día viejo. Nadie te avisa que no coinciden.                                                           |

## <picture><source media="(prefers-color-scheme: dark)" srcset="docs/img/icons/what-dark.svg"><img src="docs/img/icons/what-light.svg" alt="" width="26" align="absmiddle"></picture> Qué hace

Agregás una materia y le das lo que publicó la cátedra: un PDF, hasta cinco fotos o texto pegado. Cursada saca las unidades, los parciales, las entregas y los feriados, y junta todas las materias en una sola agenda. Arriba de todo contesta una pregunta: **¿qué estudio esta semana?**

<picture>
  <source media="(max-width: 600px) and (prefers-color-scheme: dark)" srcset="docs/img/es/reading-phone-dark.svg">
  <source media="(max-width: 600px)" srcset="docs/img/es/reading-phone-light.svg">
  <source media="(prefers-color-scheme: dark)" srcset="docs/img/es/reading-dark.svg">
  <img src="docs/img/es/reading-light.svg" alt="Un documento en cuatro pasos: pdf.js saca el texto, el código deja las líneas con fecha que nombran un examen, Gemini Nano las clasifica dentro de Chrome y el código descarta lo que la página no dice. El resultado es un parcial en 7 días con sus unidades" width="100%">
</picture>

El modelo hace solo lo que necesita lenguaje. Buscar las fechas, leer un rango y controlar que la respuesta esté de verdad en la página es código común, porque una fecha inventada es peor que una que falta.

## <picture><source media="(prefers-color-scheme: dark)" srcset="docs/img/icons/install-dark.svg"><img src="docs/img/icons/install-light.svg" alt="" width="26" align="absmiddle"></picture> Instalación

Para usarla no hay que instalar nada: [abrí el sitio](https://cursada-wolkowyski.vercel.app). Para correr tu propia copia hacen falta [Node.js](https://nodejs.org) 20.9 o más nuevo y [Git](https://git-scm.com).

### En Windows

```powershell
git clone https://github.com/wolkowyski/cursada.git
cd cursada
npm ci
npm run dev
```

### En Linux y macOS

```bash
git clone https://github.com/wolkowyski/cursada.git
cd cursada
npm ci
npm run dev
```

Abrí [localhost:3000](http://localhost:3000) y apretá «Probar con materias de ejemplo». Se cargan tres materias reales, ya leídas. Funciona sin ninguna clave.

<details>
<summary><b>Qué necesita tu computadora para leer tus propios documentos</b></summary>

|               |                                                                                             |
| ------------- | ------------------------------------------------------------------------------------------- |
| **Navegador** | Google Chrome 148 o más nuevo, en una computadora                                           |
| **Sistema**   | Windows 10 u 11, macOS 13 o más nuevo, Linux, o una Chromebook Plus                         |
| **Equipo**    | Una placa de video con más de 4 GB, o 16 GB de RAM y 4 núcleos                              |
| **Disco**     | 22 GB libres. Chrome descarga el modelo una vez, varios GB, y después funciona sin internet |

La página «Cómo funciona» dice si tu navegador puede. En cualquier otro la app anda igual, salvo la lectura: al subir un documento se recibe una respuesta de ejemplo, y la materia lo aclara.

</details>

## <picture><source media="(prefers-color-scheme: dark)" srcset="docs/img/icons/features-dark.svg"><img src="docs/img/icons/features-light.svg" alt="" width="26" align="absmiddle"></picture> Funciones

### ¿Qué estudio esta semana?

<picture>
  <source media="(max-width: 600px)" srcset="docs/img/days-phone.webp">
  <img src="docs/img/days.webp" alt="Las mismas tres materias vistas desde seis días de 2026: 7 días para el primer parcial de Bases de Datos, 4, mañana, después el segundo parcial con las unidades 4 y 5, una mesa de finales en septiembre y el parcial de Sistemas Operativos en octubre" width="100%">
</picture>

De cada materia, la próxima evaluación dentro de las tres semanas, los días que faltan y las unidades que entran, con sus temas. Una mesa de finales no es una evaluación de la cursada, así que aparece como aviso: suele no haber clases, y es momento de anotarse.

### Dos documentos dicen días distintos. ¿Cuál vale?

<picture>
  <source media="(max-width: 600px)" srcset="docs/img/conflict-phone.webp">
  <img src="docs/img/conflict.webp" alt="El estudiante pega un aviso del foro que pasa el primer parcial al 18/05. La materia muestra las dos fechas, 11/05 y 18/05, con un botón para cada una. Elige la nueva y la tabla cambia" width="100%">
</picture>

Cursada no elige por vos. Un documento nuevo completa lo que faltaba sin preguntar, y cuando contradice algo ves los dos valores y de dónde salió el nuevo.

### ¿Y si leyó algo mal?

<picture>
  <source media="(max-width: 600px)" srcset="docs/img/edit-phone.webp">
  <img src="docs/img/edit.webp" alt="El cuadro para editar un parcial: título, tipo, fecha, último día y unidades que entran" width="100%">
</picture>

Cada fecha se puede corregir: el día, el tipo y las unidades. La tabla marca lo que conviene mirar dos veces: un año que el documento no escribía, un día muy lejos del cuatrimestre o algo que ya corregiste.

### ¿Cómo viene todo el cuatrimestre?

<picture>
  <source media="(max-width: 600px)" srcset="docs/img/agenda-phone.webp">
  <img src="docs/img/agenda.webp" alt="La agenda, semana por semana, con los parciales y las entregas de todas las materias, cada una con el color de su resaltador" width="100%">
</picture>

Todas las materias juntas, semana por semana, cada una con su resaltador. Se puede ver una sola, o sumar las clases comunes.

### Y además

<table><tr><td><picture><source media="(prefers-color-scheme: dark)" srcset="docs/img/icons/report-dark.svg"><img src="docs/img/icons/report-light.svg" alt="" width="22" align="absmiddle"></picture> &nbsp;<b>Cada&nbsp;materia</b></td><td>Sus unidades con los temas, cómo se aprueba y lo que los documentos mencionan sin fecha.</td></tr><tr><td><picture><source media="(prefers-color-scheme: dark)" srcset="docs/img/icons/folder-dark.svg"><img src="docs/img/icons/folder-light.svg" alt="" width="22" align="absmiddle"></picture> &nbsp;<b>Respaldo</b></td><td>Todo se guarda en un archivo y se recupera desde ahí, para cambiar de computadora.</td></tr><tr><td><picture><source media="(prefers-color-scheme: dark)" srcset="docs/img/icons/window-dark.svg"><img src="docs/img/icons/window-light.svg" alt="" width="22" align="absmiddle"></picture> &nbsp;<b>Dos&nbsp;pestañas</b></td><td>Comparten los datos: lo que cambiás en una aparece en la otra.</td></tr><tr><td><picture><source media="(prefers-color-scheme: dark)" srcset="docs/img/icons/keys-dark.svg"><img src="docs/img/icons/keys-light.svg" alt="" width="22" align="absmiddle"></picture> &nbsp;<b>En&nbsp;el&nbsp;teléfono</b></td><td>Todas las páginas andan en una pantalla chica y solo con el teclado, y no tienen fallas WCAG 2.2 AA según axe.</td></tr><tr><td><picture><source media="(prefers-color-scheme: dark)" srcset="docs/img/icons/notes-dark.svg"><img src="docs/img/icons/notes-light.svg" alt="" width="22" align="absmiddle"></picture> &nbsp;<b>Las&nbsp;instrucciones</b></td><td>La página «Cómo funciona» muestra el texto exacto que recibe cada modelo.</td></tr></table>

## <picture><source media="(prefers-color-scheme: dark)" srcset="docs/img/icons/how-dark.svg"><img src="docs/img/icons/how-light.svg" alt="" width="26" align="absmiddle"></picture> Cómo funciona

<picture>
  <source media="(max-width: 600px) and (prefers-color-scheme: dark)" srcset="docs/img/es/where-phone-dark.svg">
  <source media="(max-width: 600px)" srcset="docs/img/es/where-phone-light.svg">
  <source media="(prefers-color-scheme: dark)" srcset="docs/img/es/where-dark.svg">
  <img src="docs/img/es/where-light.svg" alt="Las páginas, pdf.js, Gemini Nano y los datos guardados están en la computadora del estudiante. Solo sin la IA de Chrome un documento va al servidor, que contesta con un ejemplo avisado, o con Claude si alguien configura una clave" width="100%">
</picture>

No hay cuentas ni base de datos. Las materias, las fechas y las correcciones quedan en el navegador, y con la IA de Chrome el documento tampoco sale de la computadora. El sitio público no tiene clave, así que mantenerlo no cuesta nada.

<details>
<summary><b>Cómo se controla al modelo chico</b></summary>

Gemini Nano es chico. Con una planificación entera de 23 páginas, marcó todas las filas del cronograma como clases y no encontró ningún parcial. Por eso el trabajo está dividido, y cada regla de abajo salió de una falla vista con documentos reales:

- El código busca todas las líneas con fecha (`11/05`, `1° de mayo`, `11-05-2026`, `08 al 12/09`) y al modelo solo le llegan las que nombran una evaluación, una entrega o un feriado, como una lista corta.
- Una segunda pasada lee el texto completo, en partes que entran en el modelo, para sacar las unidades, cómo se aprueba y lo que no tiene fecha.
- Cada pedido tiene un límite de 90 segundos y un reintento. Una parte que falla no pierde lo que encontraron las demás.
- Una fecha, una unidad o un tema que el texto no escribe se descarta. Un título claro («2do Parcial») vale más que el tipo y el número que puso el modelo.

El código: [`documentText.ts`](src/lib/documentText.ts), [`onDevice.ts`](src/lib/onDevice.ts), [`guards.ts`](src/lib/guards.ts) y [`writtenDates.ts`](src/lib/writtenDates.ts).

</details>

<details>
<summary><b>Qué tan bien lee, medido</b></summary>

Tres documentos reales contra respuestas cargadas a mano, el 8 de diciembre de 2026, en Chrome de escritorio con una RTX 3090:

| Documento                       | Eventos con fecha | Fechas inventadas | Unidades | Tiempo    |
| ------------------------------- | ----------------- | ----------------- | -------- | --------- |
| Bases de Datos, 23 páginas      | 4 de 5            | 0                 | 8 de 8   | 70 s      |
| Sistemas Operativos, 37 páginas | 9 de 16           | 0                 | 8 de 8   | 4 a 5 min |
| Análisis Numérico, 2 páginas    | no tiene          | 0                 | 6 de 6   | 30 s      |

El segundo se leyó seis veces y dio entre 6 y 11 de sus 16 eventos con fecha, siempre con 0 inventadas. El método y lo que todavía falla están en [docs/eval-results.md](docs/eval-results.md).

</details>

<details>
<summary><b>Leer con Claude, opcional y pago</b></summary>

Quien corre su propia copia puede poner `ANTHROPIC_API_KEY` en `.env.local` (y `ANTHROPIC_MODEL`, si quiere otro). Entonces un navegador sin la IA de Chrome manda el documento a `/api/extract`, que lo lee con Claude y no lo guarda. Anthropic le cobra cada lectura al dueño de la clave. La clave queda en el servidor, y cada dirección puede pedir 10 lecturas cada 10 minutos. Este camino tiene pruebas pero nunca se midió con documentos reales, porque el proyecto no tiene presupuesto. Ver [docs/DEPLOY.md](docs/DEPLOY.md).

</details>

## <picture><source media="(prefers-color-scheme: dark)" srcset="docs/img/icons/limits-dark.svg"><img src="docs/img/icons/limits-light.svg" alt="" width="26" align="absmiddle"></picture> Límites

- Se equivoca. Algunas entregas se pierden, y una reunión puede salir como parcial. Revisá las fechas importantes contra el documento.
- Leer gratis necesita Chrome en una computadora. El teléfono muestra todo, pero no puede leer un documento nuevo.
- Un PDF escaneado no tiene texto. Sacales fotos a las páginas que importan, o pegá el texto. Las fotos no se midieron.
- Todavía no se pueden agregar ni borrar eventos a mano, solo corregirlos.
- Los datos viven en un solo navegador. Si borrás sus datos, se van las materias: exportá un respaldo cada tanto.
- Los feriados salen solo de tus documentos, no de un calendario oficial.

## <picture><source media="(prefers-color-scheme: dark)" srcset="docs/img/icons/questions-dark.svg"><img src="docs/img/icons/questions-light.svg" alt="" width="26" align="absmiddle"></picture> Preguntas

<details>
<summary><b>¿Mi documento va a algún lado?</b></summary>

Con la IA de Chrome, no: se lee dentro del navegador, y se puede comprobar en el panel de red. Sin ella, el documento va al servidor para recibir una respuesta y no se guarda.

</details>

<details>
<summary><b>¿Por qué me aparecen fechas que no son mías?</b></summary>

Tu navegador no tiene la IA de Chrome y el sitio público no tiene clave, así que la respuesta es de ejemplo. La línea del documento, en la materia, dice «respuesta de ejemplo». Borrá la materia y leé el documento en Chrome, en una computadora.

</details>

<details>
<summary><b>¿Sirve para otras universidades?</b></summary>

Sí, si el documento está en español y escribe el día antes que el mes. Se probó con programas de Ingeniería en Sistemas de la UTN Resistencia.

</details>

## <picture><source media="(prefers-color-scheme: dark)" srcset="docs/img/icons/dev-dark.svg"><img src="docs/img/icons/dev-light.svg" alt="" width="26" align="absmiddle"></picture> Contribuir

```bash
npm run lint && npm run typecheck && npm test
npm run e2e
```

La segunda línea abre la app en tu propio Google Chrome. La CI corre las dos en cada pull request, la primera en Windows y en Linux, y suma Lighthouse. Las reglas están en `src/lib`, como funciones comunes con sus pruebas; `src/components` solo dibuja. Hay más en [docs/AUDIT.md](docs/AUDIT.md) (velocidad y accesibilidad), [docs/DEPLOY.md](docs/DEPLOY.md) y [docs/REFLECTION.md](docs/REFLECTION.md) (qué funcionó y qué no), en inglés.

## <picture><source media="(prefers-color-scheme: dark)" srcset="docs/img/icons/license-dark.svg"><img src="docs/img/icons/license-light.svg" alt="" width="26" align="absmiddle"></picture> Licencia

[MIT](LICENSE) © 2026 Braian Wolkowyski. Las materias de ejemplo se cargaron a mano a partir de programas publicados por la UTN Facultad Regional Resistencia; los documentos originales no están en el repositorio.
