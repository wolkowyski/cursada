"use client";

import { useParams } from "next/navigation";
import { SubjectView } from "./SubjectView";

/** Reads the id in the browser: subjects live in localStorage, so the server has nothing to render. */
export function SubjectPage() {
  const { id } = useParams<{ id: string }>();
  return <SubjectView subjectId={id} />;
}
