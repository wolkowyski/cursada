import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { makeSubject } from "@/test/factories";
import { SubjectHeader } from "./SubjectHeader";

test("shows the subject, its term, its documents and how to pass", () => {
  const subject = makeSubject("bd", "Bases de Datos", {
    documents: [
      {
        id: "d1",
        fileName: "planificacion.pdf",
        kind: "pdf",
        // Late at night in Argentina it is already the next day in UTC.
        addedAt: new Date(2026, 2, 10, 23, 30).toISOString(),
        summary: "6 unidades, 9 eventos",
      },
    ],
    passingRules: ["75% de asistencia"],
  });
  render(<SubjectHeader subject={subject} color="violet" />);
  expect(screen.getByRole("heading", { level: 1, name: "Bases de Datos" })).toBeInTheDocument();
  expect(screen.getByText("1.er cuatrimestre 2026")).toBeInTheDocument();
  expect(screen.getByRole("list", { name: "Documentos leídos" })).toHaveTextContent(
    "planificacion.pdf: 6 unidades, 9 eventos (sumado el mar 10/03)",
  );
  expect(screen.getByRole("list", { name: "Para aprobar" })).toHaveTextContent("75% de asistencia");
});

test("without documents it says what to do", () => {
  render(<SubjectHeader subject={makeSubject("bd", "Bases de Datos")} color="violet" />);
  expect(screen.getByText(/Todavía no sumaste documentos/)).toBeInTheDocument();
});
