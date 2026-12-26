import type { ExtractErrorCode } from "./extractContract";
import type { PrepareError } from "./prepareUpload";

/** Errors of the in-browser reading with Chrome's built-in model. */
export type DeviceUploadError = "no_text" | "locked" | "device_too_long" | "device_failed";
export type UploadErrorCode = ExtractErrorCode | PrepareError | DeviceUploadError | "offline";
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
    message: "El documento es demasiado grande.",
    hint: "Con la IA de Chrome se leen hasta 20 MB; sin ella, hasta 4 MB. Dividí el PDF, subí menos fotos o pegá el texto.",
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
    hint: "Pegá el texto, o subí fotos de las páginas importantes.",
    action: "paste",
  },
  refused: {
    message: "El modelo no procesó este documento.",
    hint: "Pegá el texto, o subí fotos de las páginas importantes.",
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
  no_text: {
    message: "Este PDF no tiene texto: parece una imagen escaneada.",
    hint: "Sacale fotos a las páginas importantes y subilas, o pegá el texto.",
    action: "pick",
  },
  locked: {
    message: "Este PDF está protegido con clave.",
    hint: "Guardá una copia sin clave y subila, o pegá el texto.",
    action: "paste",
  },
  device_too_long: {
    message: "Una parte del documento es demasiado larga para la IA de Chrome.",
    hint: "Pegá solo la parte del cronograma y las unidades.",
    action: "paste",
  },
  device_failed: {
    message: "No se pudo usar la IA de Chrome.",
    hint: "Si es la primera vez, Chrome tiene que descargar el modelo: dejá la pestaña abierta y probá de nuevo.",
    action: "retry",
  },
  offline: {
    message: "No hay conexión.",
    hint: "Revisá tu conexión y probá de nuevo. El documento sigue elegido.",
    action: "retry",
  },
};
