# Setup

## Goal

Connect Billit to an MCP-capable client quickly, while keeping the first implementation safe and sandbox-oriented.

## Prerequisites

- Node.js 20+
- A Billit API key
- Optional: a Billit `PartyID` if you want to pin a specific company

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

## Current limitation

The upstream entrypoint currently reads:

- `BILLIT_API_KEY`
- `BILLIT_PARTY_ID`
- `BILLIT_CONTEXT_PARTY_ID`

Its internal client already supports a custom `baseUrl`, but that is not exposed through the published entrypoint yet. In practice, that means the current package is production-oriented by default.

## Safe development stance

Until a local wrapper or fork exposes `BILLIT_BASE_URL`, treat the upstream package as a validation tool, not the final development setup.

## Read-only validation prompts

Use prompts like these first:

- `Show my Billit companies`
- `List my bank transactions for 2026-04 ordered by ValueDate desc`
- `Show the last 20 financial transactions for company <name>`

Avoid mutation prompts until the review and approval flow exists.
