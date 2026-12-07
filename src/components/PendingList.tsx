import type { Pending } from "@/lib/schema";

export function PendingList({ pending }: { pending: Pending[] }) {
  if (pending.length === 0) return null;
  return (
    <section aria-labelledby="pending-subject" className="sheet grid gap-3">
      <h2 id="pending-subject" className="text-2xl font-extrabold">
        Pendientes
      </h2>
      <p>
        Los documentos los mencionan, pero todavía sin fecha. Aparecen en la agenda cuando llegue un documento que la
        diga.
      </p>
      <ul className="list-disc pl-6">
        {pending.map((item) => (
          <li key={item.id}>
            {item.description} ({item.count !== null ? `${item.count}, ` : ""}sin fecha)
          </li>
        ))}
      </ul>
    </section>
  );
}
