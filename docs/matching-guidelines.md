# Matching guidelines

These matching guidelines are derived from the Billit history in this account, using both the year-to-date view and a 12-month confidence check.

## What the history shows

- Most Billit financial transaction assignments are **single-order matches**
- Historical assignments are overwhelmingly **invoice-backed**
- **Exact amount** is the strongest signal
- **Date proximity** is also strong: matched transactions usually land close to the invoice date
- **Order number in the bank note exists, but it is not common enough to be required**
- There are several **recurring counterparties**, especially on the purchase side, so recurring supplier behavior should be treated as a useful supporting signal

## 12-month confidence check

The 12-month read-only analysis strengthens the same rule set rather than replacing it:

- **306 / 318** historically assigned transactions were single-assignment transactions
- A smaller but real minority were **split or grouped** across **2 to 5** assigned orders
- **325 / 333** historical order-linked assignments were **exact amount** matches
- **271 / 333** historical order-linked assignments landed within **14 days**
- **54 / 333** landed between **15 and 45 days**
- Only **8 / 333** landed beyond **45 days**
- **39 / 333** contained the order number in the transaction note
- **255 / 333** belonged to counterparties with at least **3** invoices in the observed period

## What changed after the 12-month view

The broader time window gives us more confidence in the model, with two refinements:

1. **Recurring counterparty behavior matters more than it first looked** and should be used as a meaningful supporting signal.
2. **The 45-day window is a strong rule, not an absolute rule**. Matches beyond 45 days exist, but they are rare enough to keep in manual review.

## First scoring rubric

### High confidence

Use a high-confidence suggestion when all of the following hold:

1. Same direction:
   - `Debet` transaction -> `Cost` invoice
   - `Credit` transaction -> `Income` invoice
2. Exact amount match
3. Transaction date within 14 days of invoice date
4. Single candidate only

### Medium confidence

Use a medium-confidence suggestion when:

1. Same direction
2. Exact amount match
3. Transaction date within 45 days
4. One candidate is clearly better because it belongs to a recurring counterparty or recurring cadence

### Exception lane

Route to a separate exception lane when:

1. A transaction appears to be matched against **multiple invoices**
2. The best invoice candidate is **beyond 45 days**
3. The transaction may be a grouped payment, split payment, correction, or refund

These should not be auto-promoted to a normal invoice match suggestion.

### Low confidence / manual review

Route to manual review when:

1. More than one exact-amount candidate exists
2. The match depends mostly on recurring behavior without a strong date signal
3. The transaction likely represents a split payment, grouped payment, refund, transfer, tax payment, fee, or non-invoice movement

## Important interpretation

Both the year-to-date view and the 12-month view showed that only a small fraction of unresolved transactions look like clean unpaid-invoice matches. That means the backlog should not be treated as "just invoice matching." A healthy workflow is:

1. separate likely invoice matches from non-invoice movements
2. review strong matches first
3. leave ambiguous or operational bank movements for a different classification flow
