<div align="center">

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/img/logo-dark.svg"><img src="docs/img/logo-light.svg" alt="Cursada, highlighted like a word in a notebook, next to a sticker that counts the days left" width="400"></picture>

# Cursada

**It reads the syllabus of each course and tells you what to study this week.**

For university students in Argentina. Free, with no account and no key: the AI that comes with Chrome reads the PDF on your own computer.<br><b><a href="https://cursada-wolkowyski.vercel.app">Open it in the browser</a></b> and press «Probar con materias de ejemplo». The interface is in Spanish.

<a href="#on-windows"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/img/en/download-windows-dark.svg"><img src="docs/img/en/download-windows-light.svg" alt="Install on Windows" height="46"></picture></a>
<a href="#on-linux-and-macos"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/img/en/download-linux-dark.svg"><img src="docs/img/en/download-linux-light.svg" alt="Install on Linux" height="46"></picture></a>

<a href="https://cursada-wolkowyski.vercel.app"><img src="https://img.shields.io/badge/open-vercel.app-6B4FD8?style=flat-square" alt="open: vercel.app"></a>
<a href="https://github.com/wolkowyski/cursada/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/wolkowyski/cursada/ci.yml?branch=main&style=flat-square&label=tests" alt="CI"></a>
<a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-6e7681?style=flat-square" alt="license: MIT"></a>

<img src="https://img.shields.io/badge/Next.js%2016-000000?style=flat-square&logo=nextdotjs&logoColor=white" alt="Next.js 16">
<img src="https://img.shields.io/badge/React%2019-087EA4?style=flat-square&logo=react&logoColor=white" alt="React 19">
<img src="https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript">
<img src="https://img.shields.io/badge/Tailwind%20CSS-0E7490?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS">
<img src="https://img.shields.io/badge/Gemini%20Nano-6B4FD8?style=flat-square&logo=googlegemini&logoColor=white" alt="Gemini Nano">
<img src="https://img.shields.io/badge/Zod-3E67B1?style=flat-square&logo=zod&logoColor=white" alt="Zod">
<img src="https://img.shields.io/badge/Vitest-5B7F00?style=flat-square&logo=vitest&logoColor=white" alt="Vitest">
<img src="https://img.shields.io/badge/Playwright-2E7D32?style=flat-square" alt="Playwright">

**English** · [Español](README.es.md)

[The problem](#-the-problem) &nbsp;·&nbsp;
[What it does](#-what-it-does) &nbsp;·&nbsp;
[Installation](#-installation) &nbsp;·&nbsp;
[Features](#-features) &nbsp;·&nbsp;
[How it works](#-how-it-works) &nbsp;·&nbsp;
[Limits](#-limits) &nbsp;·&nbsp;
[Questions](#-questions)

<picture>
  <source media="(max-width: 600px)" srcset="docs/img/read-phone.webp">
  <img src="docs/img/read.webp" alt="A student adds Física I, uploads its syllabus and Chrome's AI reads it in two parts. The subject fills with dates, and the home page says that the first exam is in 7 days and covers units 1 and 2" width="100%">
</picture>

<sub>An invented syllabus, read by the real model. The answer took 28 seconds and the wait is cut here.</sub>

</div>

## <picture><source media="(prefers-color-scheme: dark)" srcset="docs/img/icons/problem-dark.svg"><img src="docs/img/icons/problem-light.svg" alt="" width="26" align="absmiddle"></picture> The problem

| <picture><source media="(prefers-color-scheme: dark)" srcset="docs/img/icons/notes-dark.svg"><img src="docs/img/icons/notes-light.svg" alt="" width="36" align="absmiddle"></picture><br>Each course, its own way | <picture><source media="(prefers-color-scheme: dark)" srcset="docs/img/icons/activity-dark.svg"><img src="docs/img/icons/activity-light.svg" alt="" width="36" align="absmiddle"></picture><br>The date is not enough | <picture><source media="(prefers-color-scheme: dark)" srcset="docs/img/icons/branch-dark.svg"><img src="docs/img/icons/branch-light.svg" alt="" width="36" align="absmiddle"></picture><br>Dates change |
| :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------: | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------: | :-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------: |
|                                                       One hands out a 23-page planning PDF, another a syllabus with no dates, another a photo in the forum.                                                       |                                               Knowing that there is an exam on the 11th does not say which units it covers, and that is somewhere else in the document.                                               |                                                     The forum moves an exam and the PDF still has the old day. Nobody tells you that they disagree.                                                     |

## <picture><source media="(prefers-color-scheme: dark)" srcset="docs/img/icons/what-dark.svg"><img src="docs/img/icons/what-light.svg" alt="" width="26" align="absmiddle"></picture> What it does

You add a subject and give it what the course published: a PDF, up to five photos or pasted text. Cursada takes out the units, the exams, the deliveries and the days off, and puts every subject in one agenda. At the top it answers one question: **what do I study this week?**

<picture>
  <source media="(max-width: 600px) and (prefers-color-scheme: dark)" srcset="docs/img/en/reading-phone-dark.svg">
  <source media="(max-width: 600px)" srcset="docs/img/en/reading-phone-light.svg">
  <source media="(prefers-color-scheme: dark)" srcset="docs/img/en/reading-dark.svg">
  <img src="docs/img/en/reading-light.svg" alt="A document in four steps: pdf.js takes the text out, code keeps the lines with a date that name an exam, Gemini Nano labels them inside Chrome, and code drops what the page does not say. The result is an exam in 7 days with its units" width="100%">
</picture>

The model only does what needs language. Finding the dates, reading a range and checking that the answer is really on the page is plain code, because an invented date is worse than a missing one.

## <picture><source media="(prefers-color-scheme: dark)" srcset="docs/img/icons/install-dark.svg"><img src="docs/img/icons/install-light.svg" alt="" width="26" align="absmiddle"></picture> Installation

To use it there is nothing to install: [open the site](https://cursada-wolkowyski.vercel.app). To run your own copy you need [Node.js](https://nodejs.org) 20.9 or newer and [Git](https://git-scm.com).

### On Windows

```powershell
git clone https://github.com/wolkowyski/cursada.git
cd cursada
npm ci
npm run dev
```

### On Linux and macOS

```bash
git clone https://github.com/wolkowyski/cursada.git
cd cursada
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000) and press «Probar con materias de ejemplo». Three real subjects load, already read. It works without any key.

<details>
<summary><b>What your computer needs to read your own documents</b></summary>

|              |                                                                                    |
| ------------ | ---------------------------------------------------------------------------------- |
| **Browser**  | Google Chrome 148 or newer, on a computer                                          |
| **System**   | Windows 10 or 11, macOS 13 or newer, Linux, or a Chromebook Plus                   |
| **Hardware** | A graphics card with more than 4 GB, or 16 GB of RAM and 4 cores                   |
| **Disk**     | 22 GB free. Chrome downloads the model once, several GB, and then it works offline |

The page «Cómo funciona» says whether your browser can do it. In any other browser the app works the same, except for reading: an upload gets an example answer, and the subject says so.

</details>

## <picture><source media="(prefers-color-scheme: dark)" srcset="docs/img/icons/features-dark.svg"><img src="docs/img/icons/features-light.svg" alt="" width="26" align="absmiddle"></picture> Features

### What do I study this week?

<picture>
  <source media="(max-width: 600px)" srcset="docs/img/days-phone.webp">
  <img src="docs/img/days.webp" alt="The same three subjects seen from six days of 2026: 7 days to the first exam of Bases de Datos, 4, tomorrow, then the second exam with units 4 and 5, a week of finals in September, and the exam of Sistemas Operativos in October" width="100%">
</picture>

For each subject, the next evaluation within three weeks, the days left and the units it covers, with their topics. A call for finals is not an exam of the course, so it shows as a note: there are usually no classes, and it is time to sign up.

### Two documents say different days. Which one is right?

<picture>
  <source media="(max-width: 600px)" srcset="docs/img/conflict-phone.webp">
  <img src="docs/img/conflict.webp" alt="The student pastes a notice from the forum that moves the first exam to 18/05. The subject shows both dates, 11/05 and 18/05, with a button for each one. They choose the new one and the table changes" width="100%">
</picture>

Cursada does not choose for you. A new document fills in what was missing without asking, and when it contradicts something you see both values and where the new one came from.

### What if it read something wrong?

<picture>
  <source media="(max-width: 600px)" srcset="docs/img/edit-phone.webp">
  <img src="docs/img/edit.webp" alt="The dialog to edit an exam: title, kind, date, last day and the units it covers" width="100%">
</picture>

Every date can be corrected: the day, the kind and the units. The table marks what deserves a second look: a year that the document did not write, a day far from the term, or something you already corrected.

### What does the whole term look like?

<picture>
  <source media="(max-width: 600px)" srcset="docs/img/agenda-phone.webp">
  <img src="docs/img/agenda.webp" alt="The agenda, week by week, with the exams and deliveries of every subject, each subject in its own highlighter color" width="100%">
</picture>

Every subject together, week by week, each one with its own highlighter. You can see a single subject, or add the ordinary classes.

### And also

<table><tr><td><picture><source media="(prefers-color-scheme: dark)" srcset="docs/img/icons/report-dark.svg"><img src="docs/img/icons/report-light.svg" alt="" width="22" align="absmiddle"></picture> &nbsp;<b>Each&nbsp;subject</b></td><td>Its units with their topics, how to pass, and what the documents mention without a date.</td></tr><tr><td><picture><source media="(prefers-color-scheme: dark)" srcset="docs/img/icons/folder-dark.svg"><img src="docs/img/icons/folder-light.svg" alt="" width="22" align="absmiddle"></picture> &nbsp;<b>Backup</b></td><td>Everything goes to a file and comes back from it, to change computers.</td></tr><tr><td><picture><source media="(prefers-color-scheme: dark)" srcset="docs/img/icons/window-dark.svg"><img src="docs/img/icons/window-light.svg" alt="" width="22" align="absmiddle"></picture> &nbsp;<b>Two&nbsp;tabs</b></td><td>They share the data: what you change in one shows in the other.</td></tr><tr><td><picture><source media="(prefers-color-scheme: dark)" srcset="docs/img/icons/keys-dark.svg"><img src="docs/img/icons/keys-light.svg" alt="" width="22" align="absmiddle"></picture> &nbsp;<b>On&nbsp;a&nbsp;phone</b></td><td>Every page works on a small screen and with the keyboard alone, and has no WCAG 2.2 AA violations according to axe.</td></tr><tr><td><picture><source media="(prefers-color-scheme: dark)" srcset="docs/img/icons/notes-dark.svg"><img src="docs/img/icons/notes-light.svg" alt="" width="22" align="absmiddle"></picture> &nbsp;<b>The&nbsp;instructions</b></td><td>The page «Cómo funciona» shows the exact text that each model receives.</td></tr></table>

## <picture><source media="(prefers-color-scheme: dark)" srcset="docs/img/icons/how-dark.svg"><img src="docs/img/icons/how-light.svg" alt="" width="26" align="absmiddle"></picture> How it works

<picture>
  <source media="(max-width: 600px) and (prefers-color-scheme: dark)" srcset="docs/img/en/where-phone-dark.svg">
  <source media="(max-width: 600px)" srcset="docs/img/en/where-phone-light.svg">
  <source media="(prefers-color-scheme: dark)" srcset="docs/img/en/where-dark.svg">
  <img src="docs/img/en/where-light.svg" alt="The pages, pdf.js, Gemini Nano and the saved data are all on the student's computer. Only without Chrome's AI a document goes to the server, which answers with a labelled example, or with Claude if someone sets a key" width="100%">
</picture>

There is no account and no database. Subjects, dates and corrections are kept in the browser, and with Chrome's AI the document does not leave the computer either. The public site has no key, so it costs nothing to run.

<details>
<summary><b>How the small model is kept in line</b></summary>

Gemini Nano is small. Given a whole 23-page planning, it labelled every row of the schedule as a class and found no exam. So the work is split, and each rule below came from a failure seen with real documents:

- Code finds every line with a date (`11/05`, `1° de mayo`, `11-05-2026`, `08 al 12/09`) and only the ones that name an evaluation, a delivery or a day off go to the model, as a short list.
- A second pass reads the full text, in parts that fit the model, for the units, the rules to pass and what has no date.
- Each request has a 90-second limit and one retry. A part that fails does not lose what the others found.
- A date, a unit or a topic that the text does not write is dropped. A clear title («2do Parcial») wins over the kind and the number the model gave.

The code: [`documentText.ts`](src/lib/documentText.ts), [`onDevice.ts`](src/lib/onDevice.ts), [`guards.ts`](src/lib/guards.ts) and [`writtenDates.ts`](src/lib/writtenDates.ts).

</details>

<details>
<summary><b>How well it reads, measured</b></summary>

Three real syllabi against answers written by hand, on December 8, 2026, in desktop Chrome with an RTX 3090:

| Document                      | Dated events | Invented dates | Units  | Time       |
| ----------------------------- | ------------ | -------------- | ------ | ---------- |
| Bases de Datos, 23 pages      | 4 of 5       | 0              | 8 of 8 | 70 s       |
| Sistemas Operativos, 37 pages | 9 of 16      | 0              | 8 of 8 | 4 to 5 min |
| Análisis Numérico, 2 pages    | it has none  | 0              | 6 of 6 | 30 s       |

The second one was read six times and gave between 6 and 11 of its 16 dated events, always with 0 invented. The method and what it still misses are in [docs/eval-results.md](docs/eval-results.md) (in Spanish).

</details>

<details>
<summary><b>Reading with Claude, optional and paid</b></summary>

Whoever runs their own copy can set `ANTHROPIC_API_KEY` in `.env.local` (and `ANTHROPIC_MODEL`, if they want another one). Then a browser without Chrome's AI sends the document to `/api/extract`, which reads it with Claude and does not store it. Anthropic bills each reading to the owner of the key. The key stays on the server, and each address can ask for 10 readings every 10 minutes. This path has tests but was never measured with real documents, because the project has no budget. See [docs/DEPLOY.md](docs/DEPLOY.md).

</details>

## <picture><source media="(prefers-color-scheme: dark)" srcset="docs/img/icons/limits-dark.svg"><img src="docs/img/icons/limits-light.svg" alt="" width="26" align="absmiddle"></picture> Limits

- It makes mistakes. Some deliveries get lost, and a meeting can come out as an exam. Check the important dates against the document.
- Reading for free needs Chrome on a computer. A phone shows everything, but cannot read a new document.
- A scanned PDF has no text. Take photos of the pages that matter, or paste the text. Photos have not been measured.
- Events cannot be added or deleted by hand yet, only corrected.
- The data lives in one browser. Clearing its data deletes the subjects: export a backup now and then.
- Days off come only from your documents, not from an official calendar.

## <picture><source media="(prefers-color-scheme: dark)" srcset="docs/img/icons/questions-dark.svg"><img src="docs/img/icons/questions-light.svg" alt="" width="26" align="absmiddle"></picture> Questions

<details>
<summary><b>Does my document go anywhere?</b></summary>

With Chrome's AI, no: it is read inside the browser, and you can check it in the network panel. Without it, the document goes to the server to get an answer and is not stored.

</details>

<details>
<summary><b>Why did I get dates that are not mine?</b></summary>

Your browser does not have Chrome's AI and the public site has no key, so the answer is an example. The document's line in the subject says «respuesta de ejemplo». Delete the subject and read the document in Chrome, on a computer.

</details>

<details>
<summary><b>Does it work for other universities?</b></summary>

Yes, if the document is in Spanish and writes the day before the month. It was tested with syllabi of Systems Engineering at UTN Resistencia.

</details>

## <picture><source media="(prefers-color-scheme: dark)" srcset="docs/img/icons/dev-dark.svg"><img src="docs/img/icons/dev-light.svg" alt="" width="26" align="absmiddle"></picture> Contributing

```bash
npm run lint && npm run typecheck && npm test
npm run e2e
```

The second line opens the app in your own Google Chrome. The CI runs both on every pull request, the first one on Windows and on Linux, and adds Lighthouse. Rules live in `src/lib`, as plain functions with their tests; `src/components` only draws. More in [docs/AUDIT.md](docs/AUDIT.md) (speed and accessibility), [docs/DEPLOY.md](docs/DEPLOY.md) and [docs/REFLECTION.md](docs/REFLECTION.md) (what worked and what did not).

## <picture><source media="(prefers-color-scheme: dark)" srcset="docs/img/icons/license-dark.svg"><img src="docs/img/icons/license-light.svg" alt="" width="26" align="absmiddle"></picture> License

[MIT](LICENSE) © 2026 Braian Wolkowyski. The example subjects were written by hand from syllabi published by UTN Facultad Regional Resistencia; the original documents are not in the repository.
