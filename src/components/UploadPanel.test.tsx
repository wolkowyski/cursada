import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { ERROR_COPY } from "@/lib/errorCopy";
import { EXTRACT_ERROR_CODES, type ExtractResponse } from "@/lib/extractContract";
import type { Extraction } from "@/lib/schema";
import { createAppStore } from "@/lib/storage";
import { AppStoreProvider } from "@/lib/useAppState";
import { MemoryStorage } from "@/test/memoryStorage";
import { UploadPanel } from "./UploadPanel";

const pdfPages = vi.hoisted(() =>
  vi.fn(async (): Promise<string[]> => ["Unidad 1: Introducción\n1er parcial: 11/05/2026"]),
);
vi.mock("@/lib/pdfText", () => ({ pdfPages }));

const extraction: Extraction = {
  subjectName: "Bases de Datos",
  units: [{ number: 1, title: "Introducción", topics: [], hours: null }],
  events: [
    {
      kind: "parcial",
      title: "1er parcial",
      sequence: 1,
      date: "2026-05-11",
      endDate: null,
      originalText: "11/05",
      yearInferred: true,
      units: [1],
      modality: null,
      page: null,
    },
  ],
  pending: [],
  passingRules: [],
};

function setup() {
  let n = 0;
  const store = createAppStore(new MemoryStorage(), () => `id${++n}`);
  const subjectId = store.createSubject("Bases de Datos", { year: 2026, number: 1 });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <AppStoreProvider store={store}>{children}</AppStoreProvider>
  );
  render(<UploadPanel subjectId={subjectId} />, { wrapper });
  return { store, user: userEvent.setup() };
}

function respond(body: ExtractResponse) {
  return vi.fn(async () => Response.json(body));
}

const pdf = (bytes = 10) => new File([new Uint8Array(bytes)], "planificacion.pdf", { type: "application/pdf" });

afterEach(() => vi.unstubAllGlobals());

describe("UploadPanel", () => {
  test("a successful read adds the document to the subject and lists what it found", async () => {
    vi.stubGlobal("fetch", respond({ ok: true, extraction, mode: "live" }));
    const { store, user } = setup();
    await user.upload(screen.getByLabelText(/archivo/i), pdf());
    await user.click(screen.getByRole("button", { name: "Leer documento" }));

    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Listo: 1 unidad, 1 evento"));
    expect(screen.getByRole("list", { name: "Lo que se encontró" })).toHaveTextContent("1er parcial");
    expect(store.getSnapshot().state.subjects[0]?.documents[0]?.fileName).toBe("planificacion.pdf");
  });

  test.each(EXTRACT_ERROR_CODES)("the %s error shows its message and next step", async (code) => {
    vi.stubGlobal("fetch", respond({ ok: false, error: code }));
    const { user } = setup();
    await user.type(screen.getByLabelText(/pegá el texto/i), "Cronograma");
    await user.click(screen.getByRole("button", { name: "Leer documento" }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(ERROR_COPY[code].message);
    expect(alert).toHaveTextContent(ERROR_COPY[code].hint);
  });

  test("without a connection the document stays and can be retried", async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValueOnce(Response.json({ ok: true, extraction, mode: "live" }));
    vi.stubGlobal("fetch", fetchMock);
    const { user } = setup();
    await user.upload(screen.getByLabelText(/archivo/i), pdf());
    await user.click(screen.getByRole("button", { name: "Leer documento" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(ERROR_COPY.offline.message);
    await user.click(screen.getByRole("button", { name: "Probar de nuevo" }));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Listo"));
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  test("a PDF over 4 MB is refused without calling the server", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const { user } = setup();
    await user.upload(screen.getByLabelText(/archivo/i), pdf(4.2 * 1024 * 1024));
    await user.click(screen.getByRole("button", { name: "Leer documento" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(ERROR_COPY.too_large.message);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("the paste action moves focus to the text box", async () => {
    vi.stubGlobal("fetch", respond({ ok: false, error: "unreadable" }));
    const { user } = setup();
    await user.upload(screen.getByLabelText(/archivo/i), pdf());
    await user.click(screen.getByRole("button", { name: "Leer documento" }));
    await user.click(await screen.findByRole("button", { name: "Pegar el texto" }));
    expect(screen.getByLabelText(/pegá el texto/i)).toHaveFocus();
  });

  test("says when the answer is a stored example because no model key is set", async () => {
    vi.stubGlobal("fetch", respond({ ok: true, extraction, mode: "fixture" }));
    const { user } = setup();
    await user.type(screen.getByLabelText(/pegá el texto/i), "Cronograma");
    await user.click(screen.getByRole("button", { name: "Leer documento" }));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("respuesta de ejemplo"));
  });
});

/** Chrome's on-device model, answering every prompt with `answer`. */
function chromeAi(answer: Extraction, availability = "available") {
  const prompts: unknown[] = [];
  const session = {
    contextWindow: 20000,
    prompt: async (input: unknown) => (prompts.push(input), JSON.stringify(answer)),
    destroy: () => {},
  };
  vi.stubGlobal("LanguageModel", { availability: async () => availability, create: async () => session });
  return prompts;
}

describe("UploadPanel with Chrome's built-in AI", () => {
  test("says which AI will read the document", async () => {
    chromeAi(extraction);
    setup();
    expect(await screen.findByText(/Se lee en tu navegador con la IA de Chrome/)).toBeInTheDocument();
  });

  test("without it, says the browser has no built-in AI", async () => {
    setup();
    expect(await screen.findByText(/Este navegador no tiene la IA de Chrome/)).toBeInTheDocument();
  });

  test("reads the PDF in the browser and never calls the server", async () => {
    const prompts = chromeAi(extraction);
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    const { store, user } = setup();
    await screen.findByText(/Se lee en tu navegador/);
    await user.upload(screen.getByLabelText(/archivo/i), pdf());
    await user.click(screen.getByRole("button", { name: "Leer documento" }));

    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Listo: 1 unidad, 1 evento"));
    expect(screen.getByRole("status")).toHaveTextContent("Lo leyó la IA de Chrome");
    expect(fetch).not.toHaveBeenCalled();
    expect(JSON.stringify(prompts[0])).toContain("11/05/2026");
    expect(store.getSnapshot().state.subjects[0]?.events[0]?.date).toBe("2026-05-11");
  });

  test("reads a PDF over 4 MB, since nothing is uploaded", async () => {
    chromeAi(extraction);
    const { user } = setup();
    expect(await screen.findByText(/Hasta 20 MB/)).toBeInTheDocument();
    await user.upload(screen.getByLabelText(/archivo/i), pdf(4.5 * 1024 * 1024));
    await user.click(screen.getByRole("button", { name: "Leer documento" }));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Listo"));
  });

  test("a scanned PDF with no text says so", async () => {
    chromeAi(extraction);
    pdfPages.mockResolvedValueOnce(["", ""]);
    const { user } = setup();
    await screen.findByText(/Se lee en tu navegador/);
    await user.upload(screen.getByLabelText(/archivo/i), pdf());
    await user.click(screen.getByRole("button", { name: "Leer documento" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(ERROR_COPY.no_text.message);
  });
});
