import type { Metadata } from "next";
import Link from "next/link";
import { AiStatus } from "@/components/AiStatus";
import { DEVICE_INSTRUCTIONS } from "@/lib/onDevice";
import { buildSystemPrompt } from "@/lib/prompt";

export const metadata: Metadata = { title: "Cómo funciona" };

const sectionClass = "grid max-w-[70ch] gap-3";
const headingClass = "text-2xl font-bold text-ink";

/** Static page: it imports the real prompt so what the student reads is what the model receives. */
export default function AboutPage() {
  return (
    <main id="contenido" className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-8">
      <header className="grid max-w-[70ch] gap-2">
        <h1 className="text-4xl font-extrabold text-ink sm:text-5xl">Cómo funciona</h1>
        <p className="text-lg">
          Qué hace Cursada con tus documentos, qué le pide al modelo de lenguaje y en qué se puede equivocar.
        </p>
      </header>

      <section aria-labelledby="que-hace" className={sectionClass}>
        <h2 id="que-hace" className={headingClass}>
          Qué hace
        </h2>
        <p>
          Cada cátedra publica sus fechas a su manera: una planificación en PDF, un programa analítico, un aviso en el
          foro. Cursada lee esos documentos con un modelo de lenguaje, saca las unidades, los parciales, las entregas y
          los feriados, y los junta en una sola agenda del cuatrimestre.
        </p>
        <p>
          La vista &quot;Esta semana&quot; mira los próximos 7 días y la próxima evaluación de cada materia dentro de
          los próximos 21, y te muestra qué unidades entran para que sepas qué estudiar.
        </p>
        <p>
          Si dos documentos dicen cosas distintas sobre la misma fecha, Cursada no elige por vos: te muestra las dos y
          decidís. Cada fecha que el modelo extrae se puede corregir a mano.
        </p>
      </section>

      <section id="ia" aria-labelledby="ia-titulo" className={sectionClass}>
        <h2 id="ia-titulo" className={headingClass}>
          Qué IA usa
        </h2>
        <p>
          Cursada usa la IA que trae Google Chrome: <strong>Gemini Nano</strong>, un modelo chico que corre dentro de tu
          computadora a través de la Prompt API de Chrome. No hace falta cuenta ni clave, no cuesta nada y el documento
          no sale de tu computadora.
        </p>
        <AiStatus />
        <h3 className="text-lg font-bold">Qué necesitás</h3>
        <ul className="grid list-disc gap-2 pl-6">
          <li>Google Chrome de escritorio, versión 148 o más nueva. En el celular y en otros navegadores no está.</li>
          <li>Windows 10 u 11, macOS 13 o más nuevo, Linux, o una Chromebook Plus.</li>
          <li>Una placa de video con más de 4 GB de memoria, o 16 GB de RAM y 4 núcleos.</li>
          <li>
            22 GB libres en el disco. La primera vez, Chrome descarga el modelo (varios GB) con una conexión sin límite
            de datos; después funciona sin internet.
          </li>
        </ul>
        <p>
          Es un modelo chico y se puede equivocar más que uno grande, así que Cursada no le da el documento entero de
          una. Primero busca con reglas fijas todas las líneas que tienen una fecha, sin IA, y el modelo solo decide qué
          es cada una: un parcial, una entrega, un feriado. Después lee el texto para sacar las unidades y las
          condiciones de aprobación. Al final descarta toda fecha, unidad o tema que no esté escrito en el documento.
          Igual conviene revisar las fechas importantes. Un PDF largo tarda un par de minutos.
        </p>
        <p>
          Si el navegador no tiene la IA de Chrome, el documento va al servidor, que puede leerlo con Claude (de
          Anthropic) si quien publica la app configura una clave de API, que es paga. Esta versión pública no tiene
          clave: sin la IA de Chrome vas a ver una respuesta de ejemplo, avisada como tal. Las materias de ejemplo
          funcionan en cualquier navegador.
        </p>
      </section>

      <section aria-labelledby="datos" className={sectionClass}>
        <h2 id="datos" className={headingClass}>
          Qué datos salen de tu navegador
        </h2>
        <ul className="grid list-disc gap-2 pl-6">
          <li>
            Tus materias, fechas y correcciones se guardan solo en este navegador (en su almacenamiento local). No hay
            cuentas ni base de datos. Para pasarlas a otra compu, usá &quot;Exportar datos&quot; en la página principal.
          </li>
          <li>Con la IA de Chrome, nada sale de tu navegador: ni el documento ni lo que se extrae.</li>
          <li>
            Sin ella, sale el documento que subís, junto con el nombre de la materia, el cuatrimestre y la fecha de hoy.
            Va a nuestro servidor y de ahí al modelo. El documento no se guarda: el servidor solo anota cuánto tardó la
            lectura y cuántos tokens usó, sin el contenido. Para frenar abusos, cuenta los pedidos por dirección IP
            durante 10 minutos, en memoria; ese conteo se borra solo.
          </li>
          <li>
            Le pedimos al modelo que no extraiga nombres de personas, correos ni teléfonos, así que los datos de los
            docentes no terminan en tu agenda.
          </li>
        </ul>
      </section>

      <section aria-labelledby="prompt" className={sectionClass}>
        <h2 id="prompt" className={headingClass}>
          Qué le pedimos al modelo
        </h2>
        <p>Las instrucciones, en resumen:</p>
        <ul className="grid list-disc gap-2 pl-6">
          <li>Sacar unidades con sus temas, evaluaciones con fecha y qué unidades entran en cada una.</li>
          <li>
            No inventar fechas nunca. Lo que el documento no fecha queda como pendiente, por ejemplo &quot;3 instancias
            de evaluación&quot; sin día.
          </li>
          <li>
            Leer las fechas como día/mes, que es como se escriben acá: &quot;11/08&quot; es el 11 de agosto, no el 8 de
            noviembre.
          </li>
          <li>
            Copiar el texto original de cada fecha, para que puedas comparar. Si el documento no dice el año, se
            completa con el del cuatrimestre y la fecha queda marcada como &quot;año supuesto&quot;.
          </li>
        </ul>
        <p>
          Además, la respuesta tiene que cumplir un formato fijo, y Cursada la vuelve a validar antes de usarla. Si no
          lo cumple, se descarta en lugar de cargar datos a medias.
        </p>
        <details className="sheet">
          <summary className="cursor-pointer font-bold text-ink">Ver las instrucciones completas</summary>
          <h3 className="mt-3 font-bold">Para la IA de Chrome, con las líneas que tienen fecha</h3>
          <pre className="mt-2 overflow-x-auto whitespace-pre-wrap text-sm">{DEVICE_INSTRUCTIONS.events}</pre>
          <h3 className="mt-3 font-bold">Para la IA de Chrome, con el texto completo</h3>
          <pre className="mt-2 overflow-x-auto whitespace-pre-wrap text-sm">{DEVICE_INSTRUCTIONS.details}</pre>
          <h3 className="mt-3 font-bold">Para Claude, en el servidor</h3>
          <pre className="mt-2 overflow-x-auto whitespace-pre-wrap text-sm">{buildSystemPrompt()}</pre>
        </details>
      </section>

      <section aria-labelledby="limites" className={sectionClass}>
        <h2 id="limites" className={headingClass}>
          Limitaciones
        </h2>
        <ul className="grid list-disc gap-2 pl-6">
          <li>
            El modelo se puede equivocar, sobre todo con fotos borrosas, tablas complicadas o fechas escritas de forma
            rara. Revisá las fechas importantes contra el documento original.
          </li>
          <li>
            Una fecha muy lejos del cuatrimestre se marca &quot;fuera del cuatrimestre, revisá&quot;: suele ser un año
            mal supuesto.
          </li>
          <li>Los feriados salen solo de lo que dicen tus documentos. Cursada no consulta el calendario oficial.</li>
          <li>
            Cada lectura acepta un PDF o hasta 5 fotos: hasta 20 MB con la IA de Chrome y 4 MB si va al servidor. Si un
            PDF es muy grande, pegá el texto.
          </li>
          <li>
            Si cambiás de navegador o borrás los datos del sitio, tus materias se pierden. Exportá un respaldo cada
            tanto.
          </li>
        </ul>
        <p>
          <Link href="/">Volver a la agenda</Link>
        </p>
      </section>
    </main>
  );
}
