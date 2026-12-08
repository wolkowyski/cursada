import Link from "next/link";
import type { DeviceAvailability } from "@/lib/deviceModel";

/** One line under the upload form saying which AI will read the document, and at what cost. */
export function AiNotice({ availability }: { availability: DeviceAvailability | null }) {
  if (availability === null) return null;
  if (availability === "unavailable")
    return (
      <p className="text-sm text-graphite">
        Este navegador no tiene la IA de Chrome, así que el documento se manda al servidor. Si el servidor no tiene una
        clave de IA configurada, vas a ver una respuesta de ejemplo. <Link href="/acerca#ia">Qué IA usa Cursada</Link>
      </p>
    );
  return (
    <p className="text-sm text-graphite">
      Se lee en tu navegador con la IA de Chrome (Gemini Nano): gratis, y el documento no sale de tu computadora.
      {availability === "available" ? "" : " La primera vez, Chrome descarga el modelo, que pesa varios GB."}{" "}
      <Link href="/acerca#ia">Qué IA usa Cursada</Link>
    </p>
  );
}
