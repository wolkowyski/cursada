# Reflection

## What I set out to build

Every course at my faculty publishes its dates differently: a 23-page planning PDF, a two-page
syllabus, a photo of a forum post. I wanted one agenda for the whole term, and a view that answers the
question I actually ask on a Sunday night: what is coming this week, and which units does it cover?

## What worked

- **One contract for every reader.** Both engines end in the same `Extraction` shape, validated with
  Zod, and go through the same merge. Adding the free path later did not touch the agenda, the merge
  or the UI beyond the upload panel.
- **Pure logic in `src/lib`.** Dates, merging, conflicts, the weekly view and the storage rules are
  plain functions with tests. Most bugs were found there, in milliseconds, instead of in the browser.
- **Measuring with real documents.** The small model looked fine on short samples. On the real 23-page
  planning it labelled every schedule row a class and found no exam. Each guard in `onDevice.ts` (find
  dates with code, filter by keywords, drop dates and units the text never wrote) came from a failure
  the eval showed, and the eval shows the result: 0 invented dates on all three documents.
- **Reading date ranges in code.** An exam week written "08 al 12/09" used to vanish: the guard that
  drops invented dates looked for "08/09" and the text never writes it. Plain code now reads the range
  and the event keeps its first and last day, so "this week" shows it until it ends. The eval found
  the bug and showed the fix: the range comes back in every run since. Nano labelled that week a
  final, which put a faculty-wide call for finals in the countdown as if the student had to sit it. A
  title rule now makes a call for finals "otro", and the home page shows it as a note: classes usually
  stop those days, so sign up for the final a few days before.
- **Auditing the pages people return to.** Lighthouse CI scored every page 100 on performance, but it
  opens them empty. With saved data, the home page jumped (layout shift 0.457). A script that seeds the
  data before measuring found it, and an end-to-end test now guards it.

## What did not work

- **My first plan assumed a paid model.** The app was built around Claude and only worked in "demo"
  mode without a key. I have no API budget, and neither do the students it is for, so a useful app had
  to read documents for free. Chrome's built-in model fixed that, but late: I had to rework the reader,
  the limits (20 MB on the device instead of 4 MB through the server) and the docs. I should have asked
  "who pays for each request?" on the first day.
- **Trusting the model's structured output.** Gemini Nano sometimes ignored the JSON schema, wrapped
  the answer in markdown, or never stopped writing; `enum` and `pattern` in the schema could stall it for
  minutes. Free-text fields normalized in code, bounded numbers, timeouts with one retry and dropping a
  failed part instead of the whole read made it dependable.
- **A guard that was too strict, and a model that numbers at random.** Units fell from 8/8 to 3/8
  between two measurements. The rule that drops invented units knew "Unidad 3" and "UNIDAD III", but
  the Sistemas Operativos plan writes "Unidad Temática I". Fixing that was not enough. Logging what
  Nano returned for each part showed the real cause: it copied the list and the topics right but
  numbered them 10 to 17 in one run and 20 to 26 in the next. Now a unit with an invented number
  takes the number of the heading its topics are written under. Two lessons: test a guard with the
  real documents' wording, and look at the model's raw answer before guessing.
- **One run is not a score.** The same PDF gave 11, 11, 8, 7, 6 and 9 dated events out of 16 in six
  runs. I first compared single runs, which made noise look like a regression or a fix. The docs now
  give the range.
- **It still misses things.** Some deliveries are lost, and a staff meeting can come out as an exam. The app asks the student to check dates against the document, and
  every date keeps the text it came from so that check is quick.

## What I would change

- Decide the running cost before the architecture, and write it in the brief.
- Build the eval before the reader, with the real documents from the start, and run each document
  several times: a small model's score moves between runs.
- Measure performance with realistic state from the first Lighthouse run, not only empty pages.

## What I learned

A small local model is usable for structured extraction if code does everything code can do (finding
dates, checking that what the model returns is really in the text) and the model only does the part
that needs language. And a green CI only proves what it measures: the most useful numbers in this
project came from measuring the situations real users are in.
