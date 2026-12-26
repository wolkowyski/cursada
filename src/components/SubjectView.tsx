"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { flushSync } from "react-dom";
import { subjectColor } from "@/lib/subjectColor";
import { useAppState } from "@/lib/useAppState";
import { useHydrated } from "@/lib/useHydrated";
import { ConflictList } from "./ConflictList";
import { DeleteSubject } from "./DeleteSubject";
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
  const [leaving, startLeaving] = useTransition();
  const [editingId, setEditingId] = useState<string | null>(null);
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
    // Also while going home after deleting it: "No encontramos esa materia" would flash by.
    // A full screen tall until the saved data is read, so the footer starts below the fold and does
    // not jump down when the subject appears (Lighthouse measured that shift; see docs/AUDIT.md).
    if (!hydrated || leaving) return <main id="contenido" className="mx-auto min-h-dvh w-full max-w-6xl px-4 py-8" />;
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

  /** The pressed button goes away with its conflict: the focus stays there, or goes to the dates when none is left. */
  function settle(conflictId: string, choice: "current" | "incoming") {
    if (!subject) return;
    flushSync(() => resolveConflict(subject.id, conflictId, choice));
    (document.getElementById("conflicts") ?? document.getElementById("events"))?.focus();
  }

  function closeEditor() {
    setEditingId(null);
  }

  return (
    <main id="contenido" className="mx-auto grid w-full max-w-6xl grid-cols-1 gap-6 px-4 py-8">
      <SubjectHeader subject={subject} color={subjectColor(state.subjects, subject.id)} />
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(18rem,1fr)]">
        <div className="grid min-w-0 gap-6">
          <ConflictList subject={subject} onResolve={settle} />
          <EventsTable events={subject.events} onEdit={openEditor} />
          <UnitsList units={subject.units} color={subjectColor(state.subjects, subject.id)} />
          <PendingList pending={subject.pending} />
        </div>
        <div className="grid min-w-0 gap-6">
          <UploadPanel subjectId={subject.id} />
          <DeleteSubject
            name={subject.name}
            onDelete={() => {
              startLeaving(() => router.push("/"));
              deleteSubject(subject.id);
            }}
          />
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
