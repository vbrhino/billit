# Billit bank reconciliation

This project bootstraps a safe, review-first reconciliation workflow for Billit monthly accounting.

## Current direction

- Reuse the existing Billit MCP server instead of starting from zero
- Keep the first workflow focused on bank transaction reconciliation
- Stay read-only or dry-run by default until the review flow is stable
- Build against Billit sandbox before touching production

## What is already validated

| Area | Status | Notes |
| --- | --- | --- |
| Existing Billit MCP | Reusable | `tailormade-eu/Tailormade.BillitMcp` already exposes Billit tools |
| Financial transaction coverage | Good | Includes listing/importing financial transactions, reports, accountant feeds, and account info |
| Sandbox-first setup | Gap | The client supports a custom base URL, but the current entrypoint only reads API key and party IDs, so the published package defaults to `https://api.billit.be` |

## Project docs

- `docs/setup.md` - how to connect the current MCP safely
- `docs/billit-mcp-evaluation.md` - what the upstream MCP already covers and where it falls short
- `docs/reconciliation-workflow.md` - the target monthly workflow for review-first reconciliation

## Immediate next steps

1. Add a local wrapper or fork that exposes `BILLIT_BASE_URL` so sandbox can be used safely.
2. Add a read-only reconciliation flow that fetches candidate transactions and proposes matches.
3. Add an approval step before any Billit mutation is allowed.

## Notes

- This project is about workflow automation, not accounting or VAT advice.
- Sensitive finance data should stay local or in approved systems only.
