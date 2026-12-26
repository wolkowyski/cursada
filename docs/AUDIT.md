# Audit

Lighthouse and axe on the production build, the problem that came out of it, the fix and the numbers
before and after.

## Method

- **Build:** `npm run build && npm start` (Next.js 16.5.1, production), served locally.
- **Lighthouse 13.6.0, mobile:** the default emulated phone with simulated slow 4G and a 4× slower CPU.
  Each number is the median of 3 to 5 runs.
- **Two kinds of visit.** Lighthouse CI (`lighthouserc.json`) opens every page with empty storage, like a
  first visit. Cursada keeps everything in `localStorage`, so the pages a student actually comes back to
  only exist with saved data. Those were measured with a small script: it opens the app in headless
  Chrome, presses "Probar con materias de ejemplo", then runs Lighthouse with `disableStorageReset`
  and an empty HTTP cache, so the data stays and the download is still a first one.
- **axe:** the Playwright suite runs axe (WCAG 2.2 AA) on every page, empty and with the examples
  loaded, on desktop and on a Pixel 7.

## What the first pass found

| Page              | Visit               | Performance | LCP    | CLS       | JS     | Unused JS |
| ----------------- | ------------------- | ----------- | ------ | --------- | ------ | --------- |
| `/`               | first visit         | 1.00        | 0.75 s | 0         | 188 KB | 54 KB     |
| `/acerca`         | first visit         | 1.00        | 0.75 s | 0         | 188 KB | 55 KB     |
| `/`               | **with saved data** | **0.80**    | 0.75 s | **0.457** | 188 KB | 54 KB     |
| `/materias/ex-bd` | with saved data     | 0.95        | 2.8 s  | 0.064     | 200 KB | 50 KB     |

Accessibility and best practices were 1.00 on every page, and axe found no violations. The CI run alone
would have shown nothing to fix: its pages are empty.

## The problem chosen: the page jumps when the saved data loads

A layout shift of 0.457 is "poor" (the line is 0.25; good is under 0.1), and it happens on the page a
returning student sees first. The cause:

1. The server cannot read `localStorage`, so it renders the home page as if there were no subjects:
   "No hay evaluaciones…", "Todavía no hay fechas", the examples button.
2. In the browser, React reads the saved data and replaces that with the real agenda. Everything under
   it moves down, and with the examples a date control appears above "Esta semana" and pushes the whole
   section. Lighthouse points at that section as the element that moved.
3. The subject page had the same problem on a smaller scale: it starts empty, so the footer sits at the
   bottom of the screen and is pushed off it when the subject appears (0.064).

### The fix (commit `fix: la principal y las materias ya no saltan…`)

- The part of the home page that depends on saved data is not rendered on the server any more. Until
  the browser has read the data, a placeholder one screen tall holds its place. The heading and the
  introduction, which never change, still come in the HTML, so the first paint and the LCP stay at
  0.75 s.
- The subject page's placeholder (and its loading fallback) got the same full-screen height, so the
  footer starts below the fold and has nowhere to jump from.
- **Tests:** a unit test renders the home page as the server does and checks that no empty-state copy
  is in the HTML. A new end-to-end test loads the examples, reloads each page and adds up the layout
  shifts with a `PerformanceObserver`; it must stay under 0.01. On the previous code it failed on
  desktop with 0.179 (home) and 0.070 (subject), which is how it was checked to catch the problem.

Why not render the saved data on the server instead? It would need the data on the server: an account
and a database, which is exactly what the app avoids (no account, data never leaves the browser).

## The second fix: less JavaScript on every page

The same reports showed about 50 KB of JavaScript downloaded and never run on every page. Two sources:

- **Chrome's built-in AI reader** (`src/lib/onDevice.ts`, its schemas and zod's JSON Schema generator)
  was in the first download of every page, although it only runs when a student reads a document. It now
  loads on demand, like pdf.js already did. What every page needs (whether the browser has the model,
  opening a session) moved to `src/lib/deviceModel.ts`.
- **zod** is used on every page to validate the saved data. The full library cannot be tree-shaken, so
  all of it shipped. The data schemas now use `zod/mini` (part of the same package): same validation,
  smaller bundle. The JSON Schema the server sends to Claude was compared before and after and is
  byte-identical; a test pins it.

Commit: `perf: menos JavaScript en la primera carga de cada página`.

## After

| Page              | Visit           | Performance | LCP    | CLS   | JS     | Unused JS |
| ----------------- | --------------- | ----------- | ------ | ----- | ------ | --------- |
| `/`               | first visit     | 1.00        | 0.75 s | 0     | 177 KB | 27 KB     |
| `/acerca`         | first visit     | 1.00        | 0.75 s | 0     | 177 KB | 29 KB     |
| `/`               | with saved data | **1.00**    | 0.75 s | **0** | 177 KB | 27 KB     |
| `/materias/ex-bd` | with saved data | 0.98        | 2.5 s  | **0** | 185 KB | 26 KB     |

Accessibility 1.00 and best practices 1.00 on every page; axe still finds no violations.

## What did not improve, and why

The subject page's LCP stays around 2.5 to 2.9 s in Lighthouse's simulation (it moves between runs). Its
largest element can only be drawn after the JavaScript has loaded and read `localStorage`, so on a
simulated slow phone it is tied to the size of the framework and the app code. Things tried and
measured, then reverted:

- Removing all validation of the saved data: about 2.5 s, but the app would trust whatever is in
  storage. Not worth it.
- Not preloading the heading font: the font is still needed, the LCP did not move, and a layout shift
  appeared.
- Reading the subject id from the address instead of `useParams`, to make the page fully static: the
  Next.js router still fetches the route's data once on load, so nothing changed.

The next real step would be server rendering with stored data, which the design rules out on purpose.

## In production

The same runs against https://cursada-three.vercel.app, now also https://cursada-wolkowyski.vercel.app (same deploy; Vercel, Hobby plan), Lighthouse mobile with
simulated throttling, three runs each for the pages with saved data:

| Page              | Visit           | Performance | Accessibility | Best practices | SEO  | LCP    | CLS |
| ----------------- | --------------- | ----------- | ------------- | -------------- | ---- | ------ | --- |
| `/`               | first visit     | 1.00        | 1.00          | 1.00           | 1.00 | 0.80 s | 0   |
| `/acerca`         | first visit     | 1.00        | 1.00          | 1.00           | 1.00 | 0.79 s | 0   |
| `/`               | with saved data | 1.00        | 1.00          | 1.00           | —    | 0.80 s | 0   |
| `/materias/ex-bd` | with saved data | 0.99        | 1.00          | 1.00           | —    | 2.0 s  | 0   |

The subject page does better in production than locally (LCP 2.0 s against 2.5 to 2.9 s): Vercel serves
the JavaScript compressed from a CDN, so the simulated slow phone downloads less. The whole end-to-end
suite, axe included, also passes against the production URL (`E2E_BASE_URL`, see `docs/DEPLOY.md`).

## What the audit did not see

On December 26, 2026, thirty-four hard cases were run by hand and with scripts in a real Chrome. Lighthouse
and axe had given full marks to a page with two visible problems on a phone: the subject's table was cut, with
"Editar" out of sight, and a hidden heading made the page itself up to 49 px wider than a 390 px screen. Neither tool
looks at what does not fit. An end-to-end test now compares the width of the page with the width of the screen.

The same pass measured the speed again, old and new in turns: the download is the same (261 KB for the home page), a
400-page PDF takes 0.8 s before the model starts, and 40 subjects with 2,800 events open in 1.3 s on a processor four
times slower. Two ideas were tried and dropped because they gained nothing: reading the PDF's pages at the same time
and drawing only the visible weeks.
