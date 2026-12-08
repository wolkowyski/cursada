# Cursada

Every course publishes its dates its own way: a 23-page planning PDF, a syllabus, a forum post.
Cursada reads those documents with a language model and builds one agenda for the whole term,
with a **"This week, study this"** view: for each upcoming exam, which units it covers. A call for
finals ("Exámenes finales, 4.º llamado") is not an exam of the course, so it shows as a note instead:
classes usually stop those days, and a student preparing a final should sign up a few days before.

Made for engineering students at UTN FRRe (Argentina), so the interface is in Spanish.

![Cursada's home page with the example subjects: "Esta semana estudiá esto" counts 7 days to the first Bases de Datos exam and lists its units; each subject has its own highlighter color](docs/screenshot.png)

- **Live:** https://cursada-wolkowyski.vercel.app (press "Probar con materias de ejemplo" to see it with data)
- **Cost to run:** zero. Documents are read for free by the AI built into Chrome, on the student's own
  computer. No account, no API key, no database.

## Try it in under 5 minutes

Requirements: Node.js 20.9 or newer.

```bash
git clone https://github.com/wolkowyski/cursada.git
cd cursada
npm ci
npm run dev
```

Open http://localhost:3000 and press **"Probar con materias de ejemplo"**: three real subjects load,
already read, with their units, exams and deliveries.

To read your own documents for free, open it in desktop Chrome 148 or newer on a computer that can run
Chrome's built-in AI (see [Which AI reads the documents](#which-ai-reads-the-documents)). In any other
browser the app still works, and an upload gets a sample answer that is clearly labelled as such.

## Which AI reads the documents

|              | Chrome's built-in AI (default)                                                                                                                                                          | Claude (optional)                                  |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| Model        | Gemini Nano, through Chrome's [Prompt API](https://developer.chrome.com/docs/ai/prompt-api)                                                                                             | `claude-opus-5-5` (or `ANTHROPIC_MODEL`)           |
| Runs on      | the student's computer                                                                                                                                                                  | the server, `src/app/api/extract/route.ts`         |
| Cost         | free                                                                                                                                                                                    | paid per token by whoever deploys the app          |
| The document | never leaves the browser                                                                                                                                                                | goes to the server and to Anthropic, is not stored |
| Needs        | desktop Chrome 148+, Windows 10/11, macOS 13+, Linux or Chromebook Plus; a GPU with more than 4 GB of VRAM or 16 GB of RAM and 4 cores; 22 GB free disk for the one-time model download | `ANTHROPIC_API_KEY` set on the server              |

If the browser has the built-in AI, Cursada uses it. If not, the upload goes to `/api/extract`, which
calls Claude when the server has a key and otherwise answers with a stored example (fixture mode). The
public deployment has no key, so it costs nothing to run. The app's "Cómo funciona" page says the same
in Spanish, shows whether this browser has the built-in AI, and prints the exact instructions each
model receives.

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI[Next.js pages<br/>React client components]
    Store[(localStorage<br/>cursada:v1)]
    PDF[pdf.js<br/>text per page]
    Nano[Gemini Nano<br/>Chrome Prompt API]
  end
  subgraph Server[Vercel]
    API[/api/extract<br/>route handler/]
  end
  Claude[Claude API]

  UI -->|PDF| PDF --> Nano
  Nano -->|validated JSON| UI
  UI -->|no built-in AI| API
  API -->|key set| Claude
  API -->|no key: fixture| UI
  UI <--> Store
```

- **Everything is client-side except one route.** Subjects, dates and corrections live in
  `localStorage`; "Exportar datos" and "Importar datos" move them between computers.
- **Pure logic in `src/lib`, tested without a DOM:** the Zod schema, date handling (DD/MM), merging a
  new document into a subject (with conflicts when two documents disagree), the weekly agenda,
  storage, upload checks and the on-device reader.
- **One extraction contract.** Both engines end in the same `Extraction` shape, validated with Zod,
  and go through the same merge.

```
src/app/          pages (/, /materias/[id], /acerca) and the /api/extract route handler
src/components/   UI (client components)
src/lib/          pure logic: schema, dates, merge, agenda, storage, uploads, on-device reading
src/server/       server-only: Claude call, fixtures, rate limit
src/examples/     three real subjects, checked by hand: the demo and the eval's answer key
scripts/          the extraction eval
e2e/              Playwright + axe against the production build
```

## How the documents are read

### With Chrome's built-in AI (`src/lib/onDevice.ts`)

Gemini Nano is a small model, and testing it on the three real documents showed where it slips. Fed a
whole 23-page planning, it labelled every schedule row a class and found no exam at all. So the work
is split into small, guarded steps:

1. **pdf.js** extracts the text of each page in the browser.
2. **Plain code finds every line with a date** (`dateBlocks`: `11/05`, `13 /03 / 2026`, `3 de junio`),
   with the lines under it, since schedule tables put the date first. Only the lines that name an
   evaluation, a delivery or a day off go to the model, which then just labels a short list. Date
   ranges are read by code too (`findDateRanges`: `08 al 12/09`, `Viernes 23/10 - Sábado 24/10`,
   `3 al 7 de junio`): an event inside one keeps its first and last day.
3. **A second pass** reads the full text, in parts sized to the model's context window, for units,
   undated evaluations ("3 instancias de evaluación") and passing rules.
4. **Guard rails on every answer:**
   - small response schemas with bounded integers;
   - a 90-second limit per request with one retry;
   - Zod validation;
   - dates whose day and month the text never wrote are dropped, unless they fall inside a range
     the text writes;
   - units the text never names ("Unidad 3", "UNIDAD III", "Unidad Temática I") and topics it never
     writes are dropped;
   - a clear title ("1er Parcial Globalizador") decides the event kind, and a call for finals
     ("4.º llamado", "Mesa de exámenes") is "otro", not an exam of the course.

Every change in that list came from a failure seen with real documents; `docs/eval-results.md` has
the before and after.

### With Claude (`src/server/extract.ts`, `src/lib/prompt.ts`)

One request with the PDF or photos as document blocks and a structured-output schema generated from
the same Zod schema, validated again on arrival. The system prompt (Spanish, like the documents):

- extract units with topics, dated events, which units each exam covers, undated evaluations, and
  passing rules;
- **never invent a date**: what the document doesn't date becomes a pending item;
- dates are day/month ("11/08" is August 11), returned as ISO with the original text copied, and a
  missing year is filled from the term and flagged as assumed;
- a range ("08 al 12/09") returns its first day as `date` and its last as `endDate`;
- a call for finals is kind "otro": a period of the whole faculty, not an exam of the course;
- no names, emails or phone numbers.

The prompt never changes between requests, so it can be cached; everything that varies (subject,
term, today's date) goes after the document. The server limits each IP to 10 reads per 10 minutes.

### When things go wrong

Every failure has its own message and a way forward (`src/lib/errorCopy.ts`): too large, wrong file
type, no text in the PDF (a scan), unreadable, offline, rate limited, the built-in AI failing. A PDF
with no text suggests pasting the text instead. Dates far outside the term are flagged "fuera del
cuatrimestre, revisá", and two documents that disagree on a date show both values and let the student
choose.

## Why Next.js

The app is almost all client-side, but it needs one piece of server code that holds a secret (the
optional Claude key) and must never ship it to the browser. A Next.js route handler gives that in the
same repo and the same deploy as the pages, with static pages for everything else (the home and
"Cómo funciona" are prerendered). A plain Vite SPA would need a separate function for the key, and a
full backend would be far more than one route needs.

## Evaluation

`scripts/eval.ts` scores an extraction against the three hand-checked examples in `src/examples`:
dated events with the right kind and date, **invented dates** (returned dates the document never
writes, the failure that matters most), and units.

The free run reads the three real PDFs in the app with Gemini Nano, exports the data and scores the
backup (`npx tsx scripts/eval.ts --backup cursada-respaldo.json --label gemini-nano`). Latest run:

| Document                               | Dated events right | Invented dates | Units right | Time        |
| -------------------------------------- | ------------------ | -------------- | ----------- | ----------- |
| Bases de Datos (23 pages)              | 4/5                | 0              | 8/8         | 70 s        |
| Sistemas Operativos (37 pages, 4.4 MB) | 9/16 (6 to 11)     | 0              | 8/8         | about 5 min |
| Análisis Numérico (2 pages, no dates)  | –                  | 0              | 6/6         | 30 s        |

Sistemas Operativos was read six times on 2026-12-08, and the dated events changed from run to run
(11, 11, 8, 7, 6, 9 of 16) on the same PDF. One run is not a score, so the table shows the latest
run and the range. Code fixed three failures for good:

- the exam week "08 al 12/09" comes back with its first and last day, in every run;
- both calls for finals ("4.º llamado", "5to Llamado") come back as "otro", not as a final, in the
  four runs since the rule;
- the units went from 3/8 back to 8/8. The plan writes "Unidad Temática I", which the guard did not
  know. Nano also copied the list right but numbered it wrong (10 to 17, then 20 to 26). A unit with an
  invented number now takes the number of the heading its topics are written under.

The invented-dates column stayed at 0 in every run.

What it still misses, and why, is in [docs/eval-results.md](docs/eval-results.md). The Claude path
can be measured the same way with `--model` and an API key; it was not run, because this project was
built with no budget.

## Quality

| Check                                                                                                 | Tool                               | Where               |
| ----------------------------------------------------------------------------------------------------- | ---------------------------------- | ------------------- |
| Format, lint (Next + full `jsx-a11y` recommended), strict types                                       | Prettier, ESLint, `tsc`            | CI                  |
| 217 unit and component tests; 17 of 20 components have their own test file                            | Vitest + Testing Library           | CI                  |
| 12 end-to-end tests, each on desktop and on a Pixel 7, including the on-device read with a fake model | Playwright                         | CI                  |
| Zero WCAG 2.2 AA violations on every page, empty and with saved data                                  | axe                                | CI (in the e2e run) |
| No layout shift when saved data loads (under 0.01)                                                    | Playwright + `PerformanceObserver` | CI (in the e2e run) |
| Performance, accessibility and best practices ≥ 90 on mobile                                          | Lighthouse CI                      | CI                  |

Tests query by role and label, never by test id. The original course PDFs are not in the repo; staff
names in the privacy test are stored as hashes.

## Future improvements

- Ask how many hours a week the student has and spread the study plan over them.
- Export the agenda as `.ics` for Google Calendar.
- Add national holidays from an official source instead of only what the documents say.
- A shared rate limit with Upstash Redis, for when the Claude path runs on more than one instance.
- Measure the photo path: photos already go to Gemini Nano as image input, but only PDFs were
  evaluated.

## Docs

- [docs/DEPLOY.md](docs/DEPLOY.md): deploy checklist, environment, verification, rollback, logs.
- [docs/AUDIT.md](docs/AUDIT.md): Lighthouse and axe audit and the fix it led to.
- [docs/REFLECTION.md](docs/REFLECTION.md): what worked, what didn't, what I'd change.
- [docs/eval-results.md](docs/eval-results.md): the extraction eval, in detail (Spanish).

## License

MIT
