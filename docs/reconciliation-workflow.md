# Reconciliation workflow

## First slice

Bank transaction reconciliation for a selected month.

## In scope

- Pull financial transactions from Billit
- Identify unreconciled or review-needed items
- Find candidate matches using invoice references, amounts, counterparties, and dates
- Show a review artifact with recommendations
- Keep an audit trail of suggestions and approvals

## Out of scope

- Fully automatic posting without review
- Tax or VAT advice
- General ledger automation outside reconciliation

## Proposed flow

1. Select company and month.
2. Fetch financial transactions for that period.
3. Filter to transactions that still need matching or review.
4. Gather candidate invoices, orders, and parties.
5. Score candidates using:
   - exact or near-exact amount match
   - invoice number or payment reference match
   - counterparty match
   - date proximity
6. Classify each transaction as:
   - high confidence
   - ambiguous
   - no likely match
7. Present a review artifact with:
   - transaction details
   - suggested match or matches
   - reason for the suggestion
   - recommended next action
8. Apply changes only after explicit approval.
9. Export unresolved items for follow-up.

## Safety defaults

- Prefer read-only operations during development
- Use sandbox data whenever possible
- Keep mutation steps separate from analysis and review
