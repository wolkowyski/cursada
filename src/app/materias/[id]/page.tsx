import type { Metadata } from "next";
import { Suspense } from "react";
import { SubjectPage } from "@/components/SubjectPage";

export const metadata: Metadata = { title: "Materia" };

// The id is only known in the browser, so the page prerenders the fallback and fills in on load.
export default function Page() {
  return (
    <Suspense fallback={<p>Cargando la materia…</p>}>
      <SubjectPage />
    </Suspense>
  );
}
