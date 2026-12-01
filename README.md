# Invoice Parser

Upload an invoice PDF and get its line items and total in USD, EUR and GBP. Claude reads the
PDF, the server applies the currency and money rules in code, and live rates come from
[Frankfurter](https://frankfurter.dev).

## Prerequisites

- Node.js 22 or newer (developed and tested on Node 24)
- An Anthropic API key
- Docker with Compose (optional)

## Setup

```bash
cp .env.example .env.local
# put your key in .env.local:
# ANTHROPIC_API_KEY=sk-...
# ANTHROPIC_MODEL=            (optional, defaults to claude-sonnet-5-5)
# HOST= and PORT=             (optional, default 127.0.0.1 and 3000)
```

`.env.local` is git-ignored and is the only place the key lives.

The server only listens on localhost and refuses `POST /api/parse` from pages on other origins,
so no other machine or website can spend the API key. Docker publishes the port on
127.0.0.1 only.

## Run

**Docker** (one container, the server serves the built web app):

```bash
docker compose up --build
# open http://localhost:3000
```

Behind a VPN with a smaller MTU than Docker's 1500, outbound HTTPS from the container can stall
for a few seconds per connection. If parses fail with a rates or AI error, set the network MTU to
match the VPN in `docker-compose.yml`:

```yaml
networks:
  default:
    driver_opts:
      com.docker.network.driver.mtu: 1376 # your VPN interface's MTU
```

**Dev mode** (hot reload, Vite on 5173 proxies `/api` to Koa on 3000):

```bash
npm install
npm run dev
# open http://localhost:5173
```

**Production build without Docker:**

```bash
npm install
npm run build
npm start
# open http://localhost:3000
```

## Tests

```bash
npm test -w server   # domain rules, upload validation, extraction mapping, routes (stubbed model and rates)
npm test -w web      # API client, file checks, formatting, results table
```

Tests never call the real Anthropic API or Frankfurter; both are injected and stubbed.

## Architecture

```
browser (React/Vite)                      server (Koa)
 UploadZone --multipart POST /api/parse--> routes/parse.ts
                                             |- http/validateUpload.ts       size, mime, %PDF magic bytes
                                             |- services/extraction/         Anthropic API: PDF document block, structured output (zod)
                                             |- domain/currency.ts           resolve currency or fail with a typed error
                                             |- services/rates.ts            Frankfurter latest, 1 h in-memory cache
                                             |- domain/money.ts              decimal conversion and the total rule
 ResultsTable <------ JSON ParseResponse ----'
```

- `server/` Koa app. `createApp({ extractInvoice, getRates })` takes its dependencies, so the
  route tests swap in stubs. A central error middleware maps `AppError` codes to status + JSON.
- `web/` React + Vite single page: `UploadZone`, `ErrorBanner`, `ResultsTable`.
- `shared/api.ts` the response and error types both sides import.

## Key decisions

- **Koa.** Small and explicit: one route, one error middleware, multer for the upload. Nothing
  here needs a bigger framework.
- **Structured output for facts, code for rules.** The model only reports what is on the page
  (is it an invoice, currency code + the evidence it saw, line items, printed total), validated by
  a zod schema through `messages.parse`. Every decision (supported currency, which total to use,
  rounding, conversion) is plain TypeScript with unit tests. This keeps the model's job narrow and
  the business rules testable without API calls.
- **Frankfurter `latest`.** Free, no key, ECB reference rates. Rates change once per working day,
  so a 1 hour cache per base currency is plenty. If rates can't be fetched the request fails with
  `RATES_UNAVAILABLE`; there are no hard-coded fallback rates.
- **Decimal math.** Amounts travel as strings and are computed with `decimal.js`. The source
  column shows the amount exactly as extracted (never rounded); converted values are rounded
  half-up to 2 dp. The converted total is the source total converted directly, not the sum of the
  rounded converted lines, so a converted column can differ from its visible sum by a cent.
- **Total rule.** The printed total wins when present and > 0. If it differs from the item sum by
  more than 0.01, the UI shows a mismatch warning. If it is blank or zero (sample 01), the total is
  the sum of items and the UI says so.
- **Bare `$` means USD**, but never silently: the currency badge shows the evidence the model
  reported (for example "from '$' symbol on Balance Due"). No currency signal at all is an error,
  and a currency outside USD/EUR/GBP is a separate error that names the detected code.
- **Discounts and adjustments.** A discount attached to a line is netted into that line.
  Invoice-level rows (tax not already in line amounts, shipping, invoice-wide discounts) become
  their own rows tagged as adjustments, so the rows add up to the total.
- **Model: `claude-sonnet-5-5`, effort `low`.** Sonnet got all 4 samples right on the first pass,
  in 1.6 to 5.5 s per file, so there was no reason to pay for Opus. `ANTHROPIC_MODEL` overrides it.

## AI-assisted workflow

Built with **Claude Code** using the Superpowers skills, in this order:

1. **Brainstorm** (`brainstorming` skill): went through the brief and the 4 samples to find the
   hard cases (blank printed total, bare `$`, comma decimals, a 100% discount row, an invoice
   with no currency) and settled the stack and rules.
2. **Design doc**: architecture, response shape, error codes, currency and money rules, testing
   plan.
3. **Implementation plan** (`writing-plans`): 7 tasks with exact files, interfaces and expected
   test output for each step.
4. **Test-driven build** (`executing-plans` + `test-driven-development`): each step wrote a
   failing test first, then the code, one small commit per task. Deviations from the plan were
   logged with a reason.
5. **Review**: a fresh-context code review and a security review of the whole branch, with the
   findings fixed test-first.

How the output was validated:

- 92 server and 14 web unit/route tests, with the model and the rates API stubbed (some extractor
  tests run the real SDK client against a fake HTTP response).
- One real-key pass over the 4 samples, through curl and through the UI in a browser. That run
  found a real bug the tests had baked in (a computed total shown as `642` instead of `642.00`),
  fixed test-first.
- The Docker image was built and checked against sample 03.
- Planning documents are kept out of the repo on purpose; this section summarises them.

## Known limitations

- One file at a time; dropping several files parses only the first.
- Rates are the latest ECB rates, not the rates on the invoice date.
- Only USD, EUR and GBP are supported, by design.
- Extraction quality depends on the model. Scanned PDFs work only as well as Claude can read them,
  and PDFs over 100 pages are rejected.
- Line items are the model's reading of the page. The total mismatch warning is the main safeguard
  when the rows and the printed total disagree.

## Sample results

One pass with `claude-sonnet-5-5`, effort `low` (rates as of 2026-12-01):

| Sample | Result | Time |
| --- | --- | --- |
| 01 | USD, total **642.00**, computed from items (printed total is blank) | 3.4 s |
| 02 | USD, total **25.00**, usage rows at 0.00 and a 100% discount adjustment row | 5.5 s |
| 03 | EUR, total **19,572.00** (comma decimals read correctly) | 3.0 s |
| 04 | Error: could not identify the invoice currency | 1.6 s |
