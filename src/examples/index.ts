import type { Subject } from "@/lib/schema";
import analisisNumerico from "./analisis-numerico.json";
import basesDeDatos from "./bases-de-datos.json";
import sistemasOperativos from "./sistemas-operativos.json";

/*
  Three real subjects (UTN FRRe, Ingeniería en Sistemas), written by hand from their published
  syllabi. They are the demo data and also the expected answers for the extraction eval. JSON
  imports widen literal types, so the test file validates them against the schema instead.
*/
export const EXAMPLES = [basesDeDatos, sistemasOperativos, analisisNumerico] as Subject[];
