# Current status

This file is the handoff point for resuming the project on another machine.

## Important safety note

This repository is public. Because of that:

- **no secrets** are stored in the repo
- **no raw Billit finance data** is stored in the repo
- **no mailbox contents or attachments** are stored in the repo

Use the commands below to regenerate the relevant analysis locally.

## What is already implemented

### Billit integration

- A **local read-only Billit MCP wrapper** exists in `src/`
- It exposes only safe read/list/get-style Billit tools
- It works against the real Billit account using `.env`
- It was registered successfully in Copilot CLI on the current machine as `billit-readonly`

### Analysis scripts

The repo already contains working read-only scripts for:

- `npm run probe` — credential sanity check
- `npm run smoke` — basic Billit endpoint check
- `npm run analyze:ytd` — year-to-date historical matching analysis
- `npm run analyze -- <YYYY-MM-DD>` — custom-period historical analysis
- `npm run review:open` — overview of currently open/unassigned bank transactions
- `npm run review:missing-invoices` — current-year purchase backlog split into likely invoice buckets

## What was learned from Billit so far

### Matching behavior

Historical Billit matching is strongly biased toward:

- **single-order assignments**
- **exact amount matches**
- **short date gaps**

The strongest default invoice-match rule remains:

1. same direction (`Debet -> Cost`, `Credit -> Income`)
2. exact amount
3. within 14 days
4. single candidate

The 12-month review confirmed the same model, while showing that:

- recurring counterparties are a meaningful supporting signal
- the 45-day window is still useful, but rare exceptions exist beyond it
- multi-invoice assignments exist, but are the minority

See `docs/matching-guidelines.md` for the detailed rubric.

### Open backlog findings

There is currently a mismatch between:

- the **Billit UI expectation** from the user ("about 48 open/unresolved bank transactions")
- the **raw API-visible unassigned transaction counts**

What the API showed during the session:

- all-time unresolved transactions: **352**
- 2026 unresolved transactions: **88**
- 2026 unresolved debit transactions with note text: **74**

This likely means the Billit UI is applying an extra filter that the raw API review scripts do not yet replicate.

### Missing invoice overview

The first current-year purchase-side overview found:

- **3** strong candidates that already seem to have a matching Billit invoice
- **15** likely missing invoices from known suppliers or known historical counterparties
- the remainder split across merchant clusters and operational/non-invoice movements

The biggest remaining categories look more like:

- subscriptions
- EV charging / mobility
- rent / rent-related recurring items
- transfers / reference-only lines
- operational expenses that still need business classification

No raw supplier-level output is committed here; regenerate it locally if needed.

## Resume checklist on another machine

### 1. Clone and install

```bash
git clone https://github.com/vbrhino/billit.git
cd billit
npm install
```

### 2. Restore Billit credentials locally

Create `.env` from `.env.example` and fill in the local Billit values.

Do **not** commit `.env`.

### 3. Re-run the Billit validation

```bash
npm run probe
npm run smoke
```

### 4. Rebuild the current analysis locally

```bash
npm run analyze:ytd
npm run review:open
npm run review:missing-invoices
```

If you want to save results locally without putting them in git:

```bash
npm run review:missing-invoices > /tmp/missing-invoices.json
npm run review:open > /tmp/open-review.json
```

### 5. Re-register the Billit MCP in Copilot CLI

Adjust the absolute repo path for the new machine:

```bash
copilot mcp add billit-readonly -- /absolute/path/to/node --env-file=/absolute/path/to/billit/.env /absolute/path/to/billit/src/index.js
```

If it already exists:

```bash
copilot mcp remove billit-readonly
copilot mcp add billit-readonly -- /absolute/path/to/node --env-file=/absolute/path/to/billit/.env /absolute/path/to/billit/src/index.js
```

## Mailbox status and next step

### What we learned

The original goal was to search the historical Outlook backlog for missing invoices.

For the real personal mailbox `@outlook.com`, the clean **Microsoft Graph + personal Outlook MCP** path appears to be blocked or degraded by current Microsoft app-registration rules for new personal-account setups.

That means:

- **Microsoft-only cloud historical backlog access** is currently not the best route
- the most practical next step is **local mailbox access on the MacBook**

### Recommended next step on the MacBook

Use the local mail program already available there and continue with a **read-only local mailbox analysis**.

When resuming, the first question to answer is:

1. **Which mail client is it?**
   - Apple Mail
   - Outlook for Mac
   - Thunderbird
   - something else
2. **Where is the local mail store?**

Once that is known, build a read-only mailbox parser that can:

- search historical mail for supplier names from the Billit backlog
- inspect likely invoice emails and attachments
- correlate mailbox findings with the Billit purchase backlog

## If cloud is revisited later

Cloud is not impossible, but the good options differ from the original Microsoft-only idea:

- hosted mail API/provider
- self-hosted cloud worker using Outlook IMAP/OAuth2
- future invoice intake automation rather than historical backlog mining

Those remain optional follow-ups, not the current recommended path.
