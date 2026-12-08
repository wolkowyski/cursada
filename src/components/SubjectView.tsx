"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { subjectColor } from "@/lib/subjectColor";
import { useAppState } from "@/lib/useAppState";
import { useHydrated } from "@/lib/useHydrated";
import { ConflictList } from "./ConflictList";
import { EditEventDialog } from "./EditEventDialog";
import { EventsTable } from "./EventsTable";
import { PendingList } from "./PendingList";
import { SubjectHeader } from "./SubjectHeader";
import { UnitsList } from "./UnitsList";
import { UploadPanel } from "./UploadPanel";

export function SubjectView({ subjectId }: { subjectId: string }) {
  const { state, updateEvent, resolveConflict, deleteSubject } = useAppState();
  const hydrated = useHydrated();
  const router = useRouter();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const opener = useRef<HTMLElement | null>(null);
  const subject = state.subjects.find((s) => s.id === subjectId);

  // Focus goes back once the dialog has left the DOM: while a modal <dialog> is open the rest of
  // the page is inert, and the browser ignores focus() calls on it.
  useEffect(() => {
    if (editingId !== null || !opener.current) return;
    opener.current.focus();
    opener.current = null;
  }, [editingId]);

  if (!subject) {
    // A full screen tall until the saved data is read, so the footer starts below the fold and does
    // not jump down when the subject appears (Lighthouse measured that shift; see docs/AUDIT.md).
    if (!hydrated) return <main id="contenido" className="mx-auto min-h-dvh w-full max-w-6xl px-4 py-8" />;
    return (
      <main id="contenido" className="mx-auto grid min-h-dvh w-full max-w-6xl content-start gap-3 px-4 py-8">
        <h1 className="text-4xl font-extrabold text-ink">No encontramos esa materia</h1>
        <p>Puede que la hayas borrado, o que esté guardada en otro navegador: los datos no salen de cada navegador.</p>
        <Link href="/">Volver al inicio</Link>
      </main>
    );
  }

  const editing = subject.events.find((e) => e.id === editingId);

  function openEditor(eventId: string) {
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setEditingId(eventId);
  }

  function closeEditor() {
    setEditingId(null);
  }

  return (
    <main id="contenido" className="mx-auto grid w-full max-w-6xl grid-cols-1 gap-6 px-4 py-8">
      <SubjectHeader subject={subject} color={subjectColor(state.subjects, subject.id)} />
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(18rem,1fr)]">
        <div className="grid min-w-0 gap-6">
          <ConflictList subject={subject} onResolve={(id, choice) => resolveConflict(subject.id, id, choice)} />
          <EventsTable events={subject.events} onEdit={openEditor} />
          <UnitsList units={subject.units} color={subjectColor(state.subjects, subject.id)} />
          <PendingList pending={subject.pending} />
        </div>
        <div className="grid min-w-0 gap-6">
          <UploadPanel subjectId={subject.id} />
          <div className="grid gap-2">
            {confirmDelete ? (
              <>
                <p>Se borran sus fechas, unidades y documentos de este navegador.</p>
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    className="btn bg-margin text-white"
                    onClick={() => {
                      deleteSubject(subject.id);
                      router.push("/");
                    }}
                  >
                    Sí, borrar {subject.name}
                  </button>
                  <button type="button" className="btn-quiet" onClick={() => setConfirmDelete(false)}>
                    Cancelar
                  </button>
                </div>
              </>
            ) : (
              <button type="button" className="btn-quiet justify-self-start" onClick={() => setConfirmDelete(true)}>
                Borrar materia
              </button>
            )}
          </div>
        </div>
      </div>
      {editing && (
        <EditEventDialog
          event={editing}
          onClose={closeEditor}
          onSave={(edit) => {
            updateEvent(subject.id, editing.id, edit);
            closeEditor();
          }}
        />
      )}
    </main>
  );
}
