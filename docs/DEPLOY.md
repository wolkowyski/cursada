# Deploy

Cursada deploys to Vercel's Hobby plan from GitHub. Pushing to `main` deploys production, and every pull
request gets its own preview URL.

## Running cost

Zero by default. The public deployment has no `ANTHROPIC_API_KEY`: documents are read in the browser
by Chrome's built-in AI, and browsers without it get the stored example answer. Setting a key turns on
the paid Claude path, billed to the owner of that key per token.

## Before deploying

- [ ] CI is green on the commit: format, lint, types, unit tests, build, e2e with axe, Lighthouse.
- [ ] `npm run build && npm start` works locally, and the examples load.
- [ ] No secrets in the repo: `git grep -n "sk-ant"` finds nothing, `.env*` files are ignored.
- [ ] If the Claude path is on: a monthly spend limit is set in the Anthropic Console. The in-memory
      rate limit (10 reads per IP per 10 minutes) resets on every cold start, so the spend limit is the
      real ceiling.

## Environment variables

| Name                | Required | What it does                                                                                  |
| ------------------- | -------- | --------------------------------------------------------------------------------------------- |
| `ANTHROPIC_API_KEY` | no       | Turns on reading with Claude on the server. Without it, `/api/extract` answers with fixtures. |
| `ANTHROPIC_MODEL`   | no       | Model for that path. Default `claude-opus-5-5`.                                               |

Set them in Vercel → Project → Settings → Environment Variables, for Production only. They are read on
the server; nothing with the key reaches the client bundle.

## After deploying

1. Open the production URL: the home page loads with no console errors.
2. "Probar con materias de ejemplo" loads three subjects; "Esta semana" shows the next exams.
3. "Cómo funciona" shows whether this browser has the built-in AI.
4. In desktop Chrome with the built-in AI: upload a planning PDF. The status reads "Lo leyó la IA de
   Chrome", and the browser's network panel shows no request to `/api/extract`.
5. In another browser: upload the same PDF. The status says it is an example answer (fixture mode), or
   "Listo" if a key is set.
6. Run the end-to-end suite against production; it skips the local server when a URL is given:
   `E2E_BASE_URL=https://cursada-three.vercel.app npx playwright test` (in PowerShell, set
   `$env:E2E_BASE_URL` first). All 24 tests, axe and the layout-shift checks included, should pass.
7. Run Lighthouse (mobile) on the production URL and compare with `docs/AUDIT.md`.

## Rollback

- **Fast:** Vercel → Deployments → pick the last good deployment → "Instant Rollback". On the Hobby
  plan this goes back to the previous production deployment.
- **Further back, or to keep history clean:** `git revert <bad commit>` and push to `main`; Vercel
  deploys the revert.
- The app keeps all user data in each browser's `localStorage` under a versioned key (`cursada:v1`),
  so a rollback never loses or migrates anyone's subjects.

## What to watch

- **Vercel → Logs**, function `/api/extract`, only when a key is set. Each read with Claude logs one
  JSON line (`"event":"extract"`) with the model, the duration, the tokens, the retries and the error
  code, never the document. Look for:
  - `"error":"upstream_unavailable"` or `"timeout"`: Anthropic is failing, users see "Probar de nuevo";
  - `"error":"unreadable"` or `"refused"`: documents the model could not read;
  - `ms` and `inputTokens` creeping up: bigger documents, higher cost.
- Rate-limited requests (HTTP 429) and fixture answers are not logged as reads; the function's request
  log in Vercel shows the 429s.
- Reads with Chrome's built-in AI never reach the server, so they don't appear in any log. Their
  failures show up only in the student's browser, with their own messages.
- **Anthropic Console → Usage**, if the Claude path is on: daily spend against the limit.
