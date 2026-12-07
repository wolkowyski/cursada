import { fireEvent, render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { DemoDateControl } from "./DemoDateControl";

test("changes the date the examples are seen from", () => {
  const onChange = vi.fn();
  render(<DemoDateControl value="2026-05-04" onChange={onChange} />);
  const input = screen.getByLabelText("Ver como si fuera el");
  expect(input).toHaveValue("2026-05-04");
  fireEvent.change(input, { target: { value: "2026-06-20" } });
  expect(onChange).toHaveBeenCalledWith("2026-06-20");
});

test("ignores an emptied field", () => {
  const onChange = vi.fn();
  render(<DemoDateControl value="2026-05-04" onChange={onChange} />);
  fireEvent.change(screen.getByLabelText("Ver como si fuera el"), { target: { value: "" } });
  expect(onChange).not.toHaveBeenCalled();
});
