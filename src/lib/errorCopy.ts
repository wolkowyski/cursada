import type { ExtractErrorCode } from "./extractContract";
import type { PrepareError } from "./prepareUpload";

export type UploadErrorCode = ExtractErrorCode | PrepareError | "offline";
/** What the button next to the message does. */
export type ErrorAction = "retry" | "paste" | "pick";

export const ERROR_COPY: Record<UploadErrorCode, { message: string; hint: string; action: ErrorAction }> = {
  empty: {
    message: "No hay nada para leer.",
    hint: "Elegí un archivo o pegá el texto del documento.",
    action: "pick",
  },
  unsupported_type: {
    message: "Ese tipo de archivo no se puede leer.",
    hint: "Subí un PDF o fotos en JPG, PNG o WebP, o pegá el texto.",
    action: "pick",
  },
  too_large: {
    message: "El documento pesa más de 4 MB.",
    hint: "Dividí el PDF, subí menos fotos o pegá el texto.",
    action: "paste",
  },
  too_many: {
    message: "Se puede subir un PDF o hasta 5 fotos por vez, no las dos cosas juntas.",
    hint: "Subilos por separado: cada uno suma a la misma materia.",
    action: "pick",
  },
  bad_request: {
    message: "Faltan datos para leer el documento.",
    hint: "Revisá la materia y el archivo, y probá de nuevo.",
    action: "retry",
  },
  rate_limited: {
    message: "Hubo demasiados pedidos seguidos.",
    hint: "Esperá unos minutos. Mientras tanto podés mirar los ejemplos.",
    action: "retry",
  },
  unreadable: {
    message: "No se pudo leer este documento.",
    hint: "Pegá el texto, o cargá los eventos a mano en la materia.",
    action: "paste",
  },
  refused: {
    message: "El modelo no procesó este documento.",
    hint: "Pegá el texto, o cargá los eventos a mano en la materia.",
    action: "paste",
  },
  upstream_unavailable: {
    message: "El servicio que lee los documentos no responde.",
    hint: "Probá de nuevo en unos minutos.",
    action: "retry",
  },
  timeout: {
    message: "El documento tardó demasiado en leerse.",
    hint: "Probá de nuevo, o subí menos páginas.",
    action: "retry",
  },
  offline: {
    message: "No hay conexión.",
    hint: "Revisá tu conexión y probá de nuevo. El documento sigue elegido.",
    action: "retry",
  },
};
