import type { Extraction } from "@/lib/schema";

/*
  Without ANTHROPIC_API_KEY (a fresh clone, CI, the e2e tests) the endpoint answers with a stored
  extraction instead of calling the model, so the whole app can be run with no account.
*/
const PLACEHOLDER: Extraction = {
  subjectName: "Materia de ejemplo",
  units: [{ number: 1, title: "Unidad de ejemplo", topics: ["Tema de ejemplo"], hours: null }],
  events: [
    {
      kind: "parcial",
      title: "1er parcial",
      sequence: 1,
      date: null,
      originalText: "a confirmar",
      yearInferred: false,
      units: [1],
      modality: null,
      page: null,
    },
  ],
  pending: [],
  passingRules: [],
};

export function fixtureFor(fileName: string): Extraction {
  void fileName;
  return PLACEHOLDER;
}
