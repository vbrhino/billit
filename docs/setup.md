# Setup

## Goal

Connect Billit to an MCP-capable client quickly, while keeping the first implementation safe and read-only.

## Prerequisites

- Node.js 20+
- A Billit API key
- Optional: a Billit `PartyID` if you want to pin a specific company
- Optional: a Billit `ContextPartyID` if you act on behalf of another company

## Credential model

For the current local and single-user setup, a Billit API key is enough. We do not need OAuth yet unless this project later turns into a broader multi-user or third-party integration.

## What I need from you

1. `BILLIT_API_KEY` - required
2. `BILLIT_PARTY_ID` - recommended if you already know which company should be the default
3. `BILLIT_CONTEXT_PARTY_ID` - only if this setup should act on behalf of another company or accountant context

Please put those values in a local `.env` copied from `.env.example`. Do **not** paste secrets into chat.

## Upstream MCP quick start

The current fastest way to connect Billit is to reuse the upstream package:

```json
{
  "command": "npx",
  "args": ["-y", "@tailormade/billit-mcp"],
  "env": {
    "BILLIT_API_KEY": "<your-api-key>",
    "BILLIT_PARTY_ID": "<optional-party-id>",
    "BILLIT_CONTEXT_PARTY_ID": "<optional-context-party-id>"
  }
}
```

Use that block in the MCP client you prefer. In Copilot CLI, register or manage MCP servers with `/mcp`.

## Local read-only wrapper

This repo now includes a local MCP server that exposes only read-only Billit tools:

- `billit_get_account_info`
- `billit_search_company`
- `billit_list_typecodes`
- `billit_list_parties`
- `billit_get_party`
- `billit_list_orders`
- `billit_get_order`
- `billit_list_financial_transactions`
- `billit_list_reports`
- `billit_get_report`

Install dependencies:

```bash
cd /mnt/c/javadev/E/rhinovb/billit
npm install
```

Validate credentials without printing finance data:

```bash
npm run probe
```

Run a repeatable read-only smoke test:

```bash
npm run smoke
```

Run the historical/backlog analysis script:

```bash
npm run analyze:ytd
```

Or choose a custom start date:

```bash
npm run analyze -- 2026-01-01
```

Run the open bank statement review:

```bash
npm run review:open
```

Run the missing-invoice overview for the current-year purchase backlog:

```bash
npm run review:missing-invoices
```

Or choose a custom start date:

```bash
npm run review:missing-invoices -- 2026-01-01
```

Start the local MCP server:

```bash
npm start
```

Example MCP config:

```json
{
  "command": "node",
  "args": [
    "--env-file=/mnt/c/javadev/E/rhinovb/billit/.env",
    "/mnt/c/javadev/E/rhinovb/billit/src/index.js"
  ]
}
```

## Current limitation

The upstream entrypoint currently reads:

- `BILLIT_API_KEY`
- `BILLIT_PARTY_ID`
- `BILLIT_CONTEXT_PARTY_ID`

The upstream package is production-oriented by default and exposes both read and write tools. That is acceptable for discovery, but it is not the right default for our first production-connected workflow.

## Safe development stance

Use production only through a read-only wrapper or filtered Billit tool set. Do not rely on prompt wording alone to prevent mutations.

## Read-only validation prompts

Use prompts like these first:

- `Show my Billit companies`
- `List my bank transactions for 2026-04 ordered by ValueDate desc`
- `Show the last 20 financial transactions for company <name>`

Avoid mutation prompts until the review and approval flow exists.
