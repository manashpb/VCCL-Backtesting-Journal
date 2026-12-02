# Backtesting Journal

A self-hosted manual backtesting journal built from the Trading Journal interface. React, Express and SQLite; single owner, INR accounting and IST trade times. This app records historical research; it does not run a replay engine or place orders.

## Workflow

1. In Configuration, add instruments and their point-value convention. Prices per unit use multiplier 1; quantities in lots require the captured lot size. Do not apply both.
2. Save a strategy with explicit setup, entry, stop, exit, sizing and exclusion rules. Saving the same name creates the next immutable version.
3. Create a test batch: strategy version, historical period, instruments, timeframe, source, cost/slippage convention, objective and Development or Validation phase. Batch definitions remain fixed; create a new batch to change assumptions.
4. Open Record trade from a batch, or New Trade in the Trade Log. Select the batch and enter the historical entry time. The journal creates or reuses that batch's historical day automatically from the entry date in IST. No separate daily session is required. Dates must fall within the batch period.
5. Form and YAML text entry share the selected batch. Record planned risk, actual costs, setup, market condition and rule adherence. Changing a trade's date or batch moves it to the corresponding historical day automatically.
6. Daily context and reviews are optional in Test Workspace. Use “Mark reviewed — no trade” for a historical day with no trades; notes and reasons are optional. Before-entry thesis, exit reason and after-exit review remain separate. Save and reopen a trade to attach labelled screenshots. These are editable personal records, not an immutable audit log.
7. Compare batches in Results. Complete or archive finished batches; reopen a batch before changing its trades. Use a separate historical validation period rather than repeatedly tuning against it.

Four recording profiles support options scalping, positional option hedges, prop trades and cash stocks. Multi-leg fills, scaling, partial exits, custom versioned analysis fields, tags, screenshots and CSV exports follow the original journal accounting. New data is stored separately in `server/backtesting.db` and `server/snapshots/`; no live journal data is imported.

## Run

Node.js 22.23.4+ (or a current Node 24 release).

```sh
npm ci
npm run setup
npm run build
npm test
npm start
```

Development: `npm run dev` (Vite port 5173, API port 5000). Built app: loopback port 5000. Production requires `JOURNAL_USER` and `JOURNAL_PASSWORD`. Copy `.env.example` to `.env`, fill privately, and start with `node --env-file=.env server/dist/index.js`.

For a reverse proxy route, set `JOURNAL_BASE_PATH=/backtesting/` during the build; the proxy must strip that prefix. Runtime `PORTAL_ORIGIN` must match the browser's external origin for mutation checks. Authentication covers frontend, API and images; only `/api/health` is public. Keep the application on loopback behind the authenticated workspace and its existing HTTPS endpoint.

## Reports and exports

Closed net P&L includes entered trade and execution costs. Slippage assumptions are documentation: incorporate simulated slippage in recorded fills. R = closed net P&L / positive planned risk. Missing risk excludes a trade from R metrics but retains it in monetary totals and win rate. Breakevens count as closed trades, not wins. Profit factor is undefined without losing trades. Closed-trade drawdown uses cumulative R ordered by exit time, not intratrade or open-position equity. Longest losing streak uses all closed trades. Development/validation, strategy version and batch remain visible in comparisons.

CSV exports include session ID, adherence, setup, market condition and full framework data. Results also exports all strategies, batches, sessions and trades as JSON. Uploaded image bytes are not included; retain a server backup.

## Operations

`ecosystem.config.cjs` starts a separate `backtesting-journal` PM2 process. Keep `.env`, database and snapshots out of Git. Stop only this process before archiving the database and snapshots together; restart afterward, and keep a private off-machine backup. Restoring requires stopping the process and restoring those files together. Never use the real trading journal database as `DB_PATH`. For the default data paths, run `bash scripts/backup.sh /absolute/private/backup/directory` on the server. It briefly stops only this application and restarts it on exit; review the script if you override storage paths. Copy the resulting private archive off the machine.

Tests cover inherited accounting, YAML parsing and template updates, plus strategy versions, historical date validation, sessions, trade linkage, batch state, image upload, authentication, cross-origin writes and R metrics.

The dependency audit currently reports an upstream picomatch ReDoS advisory in build/install tooling (Vite and sqlite3's node-gyp dependency chain). The app does not accept user-supplied glob patterns. Review upstream patches when upgrading; do not downgrade runtime libraries solely to satisfy the audit.

## Options scalping capture entry

Options scalps use clean AOC YAML, quantity defaulting to 65 units, a separate
Comments text box, and tag buttons outside YAML. Inputs are entry/exit times,
CE/PE, strike, direction, entry/SL/target/exit prices, quantity, spot entry/exit,
entry delta, CE/PE OI Change percentages, entry support/resistance strikes,
distance in strikes, and both level bases. The batch resolves the configured
option instrument. Ambiguous instruments require fixing batch/configuration.
Times accept local IST or explicit +05:30 offsets. New trades use multiplier 1
with quantities in units, avoiding applying lot size twice. Planned risk is
entry-to-stop distance times quantity. Existing accounting settings, analysis,
notes and framework templates are retained when editing. Captured context is
saved in framework.capture; strategy and batch definitions remain unchanged.
Screenshots may be attached by reopening the saved scalp.

The general Form editor and other recording profiles remain available.
`scripts/sync-journal-tags.py` adds categories/tags by name from a read-only
Trading Journal connection. It backs up the destination and preserves existing
IDs, custom tags and associations. It never writes to Trading Journal.

The options scalping editor provides synchronized Form and YAML tabs for both
new and existing trades. Switching tabs retains the same values, comments, tags
and pending screenshots. Copy a screenshot and press Ctrl+V in the screenshot
area (or an editor field); ordinary text paste still works. Pasted images are
previewed and uploaded when the trade is saved. If an image upload fails after
creation, retrying Save reuses that trade ID and retains unfinished images.
The scalp viewer shows captured context rather than retired analysis fields
and observation/source placeholders.

Options scalping includes optional distance_from_safe_level, blank by default
and entered manually as a signed number. New trade Comments start with
Market conditions, Entry reason, and Analysis headings in both Form and YAML.
Existing notes are preserved. Empty safe-level distance is accepted when saving.

### Taken and observed trades

Every recording profile includes Participation: Taken (default), Skipped — uncertain, Missed, or Skipped — rule-based. Observed trades require a skipping reason and keep their hypothetical entry/exit, sizing, tags and screenshots. Mark “Identified after outcome” when appropriate; rule adherence stays independent. Record the classification and reason before revealing the outcome where possible.

All backtest totals, expectancy, equity curves, drawdown, losing streaks, batch comparisons and main CSV results use Taken trades only. Results contains a separate Observed-trade review with hypothetical metrics by participation and skipping reason, and a separate CSV export. The Trade Log participation filter supports Taken, each observed class, all observed, or all records; cards/details label excluded P&L as hypothetical. JSON and trade-log CSV preserve participation, reason and hindsight flags. Existing records default to Taken during migration; history, configuration and comments remain intact. Participation is journal metadata alongside the form/YAML editor, so existing extension YAML remains compatible.

### Research Notes

Research Notes is a separate idea library, independent of trades and P&L. Create one idea card per observation with a title, hypothesis, conditions/exceptions, comma-separated tags and status (Exploring, Testing, Supported, Rejected or Inconclusive). Search cards by their content, evidence notes or historical dates; filter by status or tag. Status is a manual research assessment, not a statistical conclusion.

Open a card and add dated evidence: historical market date, comments, Supports/Contradicts/Inconclusive outcome, optional batch/trade links, and up to three pasted screenshots (5 MB each). Notes have separate automatic created/updated timestamps; evidence is sorted by historical date. Edit ideas and evidence as your understanding develops. Cards summarize evidence counts and the latest market date. When a hypothesis becomes testable, use the Strategy library link to create a new strategy version and batch; previous strategy rules remain immutable.

The Trade Log offers an Add research note shortcut. Research Notes can export the complete idea library, including evidence and images, as JSON. Screenshots are stored inside the research database and are included in its backup. Existing trade screenshots retain their separate storage and backup requirements. Research notes are private journal data and must never be committed to Git.

### RR calculation

Vanilla shows average winning net P&L / average losing net P&L. Lot-normalized shows both average signed price points and the arithmetic mean of each trade's points / initial stop distance. Price movement already normalizes position size, including quantities recorded as units or lots. Losses and break-even trades remain in the per-trade averages. Points exclude costs and use option premium prices for options. Missing/invalid stops exclude RR only; missing prices and leg-based strategies exclude both. The panel includes each trade's points, risk points and RR with exclusion reasons. Compare the same instrument for average points. Existing planned-risk R metrics retain their definition.

The trade-wise RR bar plot shows each closed trade in exit-time order, with gain/loss colors, a zero baseline, average RR reference line, hover details and an exact-values table. It follows the same filtered trades as the RR panel. Missing RR stays as a gap; the plot always uses point-based trade RR, including in Vanilla mode.
