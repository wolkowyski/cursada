import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { makeEvent } from "@/test/factories";
import { EventDate } from "./EventDate";

test("shows the short date", () => {
  render(<EventDate event={makeEvent("e", { date: "2026-05-11" })} />);
  expect(screen.getByText("lun 11/05")).toBeInTheDocument();
});

test("shows a range with its first and last day", () => {
  render(<EventDate event={makeEvent("e", { date: "2026-09-08", endDate: "2026-09-12" })} />);
  expect(screen.getByText(/mar 08\/09/).closest("span")).toHaveTextContent("mar 08/09 al sáb 12/09");
});

test("flags an inferred year", () => {
  render(<EventDate event={makeEvent("e", { date: "2026-08-11", yearInferred: true })} />);
  expect(screen.getByText("año supuesto")).toBeInTheDocument();
});

test("flags a date outside the term", () => {
  render(<EventDate event={makeEvent("e", { date: "2026-10-23", outsideTerm: true })} />);
  expect(screen.getByText("fuera del cuatrimestre, revisá")).toBeInTheDocument();
});

test("an undated event says so", () => {
  render(<EventDate event={makeEvent("e")} />);
  expect(screen.getByText("sin fecha todavía")).toBeInTheDocument();
});
