# Billit bank reconciliation

This project bootstraps a safe, review-first reconciliation workflow for Billit monthly accounting.

## Current direction

- Reuse the existing Billit MCP server instead of starting from zero
- Keep the first workflow focused on bank transaction reconciliation
- Stay read-only or dry-run by default until the review flow is stable
- Use Billit production for phase 1, but only through read-only guardrails

## What is already validated

| Area | Status | Notes |
| --- | --- | --- |
| Existing Billit MCP | Reusable | `tailormade-eu/Tailormade.BillitMcp` already exposes Billit tools |
| Financial transaction coverage | Good | Includes listing/importing financial transactions, reports, accountant feeds, and account info |
| Read-only safety | Implemented locally | This repo now includes a local MCP server that only exposes read-only Billit tools for phase 1 |

## Project docs

- `docs/setup.md` - how to connect the current MCP safely
- `docs/billit-mcp-evaluation.md` - what the upstream MCP already covers and where it falls short
- `docs/reconciliation-workflow.md` - the target monthly workflow for review-first reconciliation
- `docs/matching-guidelines.md` - the first matching rubric derived from your own Billit history
- `docs/current-status.md` - sanitized project handoff and resume notes
- `examples/local-readonly-mcp-server.json` - example MCP config for the local read-only wrapper

## Immediate next steps

1. Use `npm run review:open` to generate a read-only review artifact for the currently open bank statement lines.
2. Use `npm run review:missing-invoices` to focus on likely missing purchase invoices in the current-year purchase backlog.
3. Add an approval step before any Billit mutation is allowed.

## Notes

- This project is about workflow automation, not accounting or VAT advice.
- Sensitive finance data should stay local or in approved systems only.
- For local single-user use, a Billit API key is enough for now; OAuth only matters if this becomes a broader multi-user integration.
