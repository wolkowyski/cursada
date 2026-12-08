/*
  A call for finals ("Exámenes finales, 4.º llamado", "Mesa de exámenes") is a period of the whole
  faculty, often a week or two without classes. It is not an evaluation of the course, so it gets
  a note instead of a countdown. A course's own "Examen final" is not one.
*/

const fold = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

const PERIOD = /mesas? de examen|turnos? de examen|examenes finales/;
// "Llamado" alone can be a call for anything ("Llamado a inscripción"); it needs an exam nearby.
const CALL = /llamado/;
const EXAM = /examen|final|mesa/;

export function isExamPeriod(title: string): boolean {
  const text = fold(title);
  return PERIOD.test(text) || (CALL.test(text) && EXAM.test(text.replace(/llamados?/g, "")));
}
