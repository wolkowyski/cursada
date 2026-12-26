import { formatShort, todayIso } from "@/lib/dates";
import { termLabel } from "@/lib/labels";
import type { Subject } from "@/lib/schema";
import type { Highlighter } from "@/lib/subjectColor";

export function SubjectHeader({ subject, color }: { subject: Subject; color: Highlighter }) {
  return (
    <header className="grid gap-3">
      <h1 className="text-4xl font-extrabold sm:text-5xl">
        <span className={`hl-${color} marker`}>{subject.name}</span>
      </h1>
      <p className="text-lg text-graphite">
        {termLabel(subject.term)}
        {subject.isExample ? ". Materia de ejemplo." : ""}
      </p>
      {subject.documents.length === 0 ? (
        <p>
          Todavía no sumaste documentos. Subí la planificación o el programa analítico para cargar fechas y unidades.
        </p>
      ) : (
        <ul aria-label="Documentos leídos" className="grid gap-1">
          {subject.documents.map((doc) => (
            <li key={doc.id}>
              <span className="font-bold">{doc.fileName}</span>: {doc.summary}{" "}
              <span className="text-graphite">(sumado el {formatShort(todayIso(new Date(doc.addedAt)))})</span>
            </li>
          ))}
        </ul>
      )}
      {subject.passingRules.length > 0 && (
        <div>
          <h2 className="text-lg font-bold">Para aprobar</h2>
          <ul aria-label="Para aprobar" className="list-disc pl-6">
            {subject.passingRules.map((rule) => (
              <li key={rule}>{rule}</li>
            ))}
          </ul>
        </div>
      )}
    </header>
  );
}
