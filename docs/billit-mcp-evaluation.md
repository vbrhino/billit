# Billit MCP evaluation

## Upstream project

- Repository: `tailormade-eu/Tailormade.BillitMcp`
- Package: `@tailormade/billit-mcp`
- Stack: TypeScript, Node.js, `@modelcontextprotocol/sdk`

## Relevant capabilities for reconciliation

| Capability | Status | Notes |
| --- | --- | --- |
| `billit_get_account_info` | Available | Useful for discovering companies and PartyIDs tied to the API key |
| `billit_list_financial_transactions` | Available | Supports full-text search, OData filters, ordering, and pagination |
| `billit_import_financial_transactions` | Available | Supports CODA and MT940 imports |
| `billit_list_reports` / `billit_get_report` | Available | Can support month-end visibility and reporting |
| Accountant feed tools | Available | Useful if accountant handoff becomes part of the workflow |
| Orders and party tools | Available | Needed for candidate matching against invoices and counterparties |

## Observed gaps

| Gap | Why it matters |
| --- | --- |
| No exposed sandbox/base URL setting in the published entrypoint | The first implementation should run safely against Billit sandbox |
| No dedicated reconciliation workflow tool | We still need a higher-level matching and review layer on top of raw API tools |
| No approval guardrail in the upstream package itself | Our project should default to review-first behavior before any mutation |

## Working conclusion

The upstream MCP is strong enough to reuse as the Billit API bridge. The next piece we need is not a new API surface, but a project-specific wrapper and workflow layer focused on:

1. sandbox-safe setup
2. read-only reconciliation analysis
3. human approval before changes are applied
