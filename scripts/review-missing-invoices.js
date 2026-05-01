import { BillitClient } from "../src/api/client.js";
import { getBillitConfig } from "../src/config.js";
import { amount, dateGapDays, dateOnly, fetchAll } from "./lib/backlog-utils.js";

const genericStopTokens = new Set([
  "BE",
  "EUR",
  "VAN",
  "VOOR",
  "THE",
  "AND",
  "PAYMENT",
  "CARD",
  "ONLINE",
  "SEPA",
  "OVERSCHRIJVING",
  "MEDEDELING",
  "MEDEDEL",
  "FACTUUR",
  "INV",
  "REF",
  "BELGIUM",
  "LONDON",
  "MUNICH",
  "STOCKHOLM",
  "LUXEMBOURG",
  "BRUSSELS",
  "BRUSSEL",
  "BASSE",
  "ROOTBIJGA",
  "ESTOCKHOLM",
  "YOUTUBEPLONDON",
]);

function tokenize(text) {
  return [...String(text ?? "").toUpperCase().matchAll(/[A-Z]{3,}/g)]
    .map((match) => match[0])
    .filter((token) => !genericStopTokens.has(token));
}

function buildHistoricalNoteModel(transactions, orderById) {
  const tokenToParties = new Map();

  for (const transaction of transactions) {
    const noteTokens = [...new Set(tokenize(transaction.Note))];
    if (noteTokens.length === 0) {
      continue;
    }

    for (const entity of Array.isArray(transaction.AssignedEntities) ? transaction.AssignedEntities : []) {
      const order = orderById.get(Number(entity.EntityID));
      const party = order?.CounterParty?.DisplayName || order?.CounterParty?.VATNumber;
      if (!party) {
        continue;
      }

      for (const token of noteTokens) {
        const partyMap = tokenToParties.get(token) ?? new Map();
        partyMap.set(party, (partyMap.get(party) ?? 0) + 1);
        tokenToParties.set(token, partyMap);
      }
    }
  }

  return tokenToParties;
}

function suggestHistoricalParties(note, tokenToParties) {
  const scores = new Map();
  const matchedTokens = new Map();

  for (const token of [...new Set(tokenize(note))]) {
    const partyMap = tokenToParties.get(token);
    if (!partyMap) {
      continue;
    }

    const partyCount = partyMap.size;
    if (partyCount > 3) {
      continue;
    }

    for (const [party, count] of partyMap.entries()) {
      const increment = (token.length * count) / partyCount;
      scores.set(party, (scores.get(party) ?? 0) + increment);

      const partyTokens = matchedTokens.get(party) ?? new Set();
      partyTokens.add(token);
      matchedTokens.set(party, partyTokens);
    }
  }

  return [...scores.entries()]
    .map(([party, score]) => ({
      party,
      score: Number(score.toFixed(2)),
      matchedTokens: [...(matchedTokens.get(party) ?? new Set())].sort(),
    }))
    .sort((left, right) => right.score - left.score)
    .slice(0, 3);
}

function merchantSignature(note) {
  const tokens = tokenize(note).filter((token) => token.length >= 4).slice(0, 3);
  if (tokens.length === 0) {
    return "UNIDENTIFIED";
  }
  return tokens.join(" ");
}

function currentYearStart() {
  return `${new Date().getFullYear()}-01-01`;
}

async function main() {
  const startDate = process.argv[2] || currentYearStart();
  const client = new BillitClient(getBillitConfig());

  const [transactions, orders] = await Promise.all([
    fetchAll(client, "/v1/financialTransactions?$orderby=ValueDate desc"),
    fetchAll(client, `/v1/orders?$filter=${encodeURIComponent("OrderType eq 'Invoice'")}&$orderby=OrderDate desc`),
  ]);

  const orderById = new Map(orders.map((order) => [Number(order.OrderID), order]));
  const unpaidCostInvoices = orders.filter((order) => order.Paid !== true && order.OrderDirection === "Cost");
  const tokenToParties = buildHistoricalNoteModel(transactions, orderById);

  const purchaseBacklog = transactions.filter((transaction) => {
    const unresolved = !Array.isArray(transaction.AssignedEntities) || transaction.AssignedEntities.length === 0;
    return unresolved
      && String(transaction.ValueDate || "").slice(0, 10) >= startDate
      && transaction.TransactionType === "Debet"
      && String(transaction.Note || "").trim() !== "";
  });

  const existingInvoiceCandidates = [];
  const likelyMissingInvoicesFromKnownSuppliers = [];
  const merchantGroups = new Map();

  for (const transaction of purchaseBacklog) {
    const transactionAmount = amount(transaction.TotalAmount);
    const invoiceMatches = unpaidCostInvoices.filter((order) => {
      if (Math.abs(transactionAmount - amount(order.TotalIncl)) >= 0.01) {
        return false;
      }

      const gap = dateGapDays(transaction.ValueDate, order.OrderDate);
      return gap !== null && gap <= 45;
    });

    if (invoiceMatches.length === 1) {
      const [order] = invoiceMatches;
      existingInvoiceCandidates.push({
        transactionId: transaction.BankAccountTransactionID,
        date: dateOnly(transaction.ValueDate),
        amount: Number(transactionAmount.toFixed(2)),
        note: String(transaction.Note || "").slice(0, 120),
        counterparty: order?.CounterParty?.DisplayName || order?.CounterParty?.VATNumber || "unknown",
        orderId: order.OrderID,
        orderNumber: order.OrderNumber,
        gapDays: dateGapDays(transaction.ValueDate, order.OrderDate),
      });
      continue;
    }

    const suggestions = suggestHistoricalParties(transaction.Note, tokenToParties);
    const [topSuggestion, secondSuggestion] = suggestions;
    if (topSuggestion && topSuggestion.score >= 12 && (!secondSuggestion || topSuggestion.score >= secondSuggestion.score * 1.5)) {
      likelyMissingInvoicesFromKnownSuppliers.push({
        transactionId: transaction.BankAccountTransactionID,
        date: dateOnly(transaction.ValueDate),
        amount: Number(transactionAmount.toFixed(2)),
        note: String(transaction.Note || "").slice(0, 120),
        suggestedCounterparty: topSuggestion.party,
        matchedTokens: topSuggestion.matchedTokens,
        score: topSuggestion.score,
      });
      continue;
    }

    const key = merchantSignature(transaction.Note);
    const group = merchantGroups.get(key) ?? {
      signature: key,
      count: 0,
      totalAmount: 0,
      sampleTransactions: [],
    };
    group.count += 1;
    group.totalAmount += transactionAmount;

    if (group.sampleTransactions.length < 5) {
      group.sampleTransactions.push({
        transactionId: transaction.BankAccountTransactionID,
        date: dateOnly(transaction.ValueDate),
        amount: Number(transactionAmount.toFixed(2)),
        note: String(transaction.Note || "").slice(0, 120),
      });
    }

    merchantGroups.set(key, group);
  }

  const result = {
    summary: {
      startDate,
      purchaseBacklog: purchaseBacklog.length,
      existingInvoiceCandidates: existingInvoiceCandidates.length,
      likelyMissingInvoicesFromKnownSuppliers: likelyMissingInvoicesFromKnownSuppliers.length,
      merchantClustersWithoutInvoice: [...merchantGroups.values()].reduce((sum, group) => sum + group.count, 0),
    },
    existingInvoiceCandidates,
    likelyMissingInvoicesFromKnownSuppliers,
    topMerchantClustersWithoutInvoice: [...merchantGroups.values()]
      .map((group) => ({
        ...group,
        totalAmount: Number(group.totalAmount.toFixed(2)),
      }))
      .sort((left, right) => right.count - left.count || right.totalAmount - left.totalAmount)
      .slice(0, 20),
  };

  console.log(JSON.stringify(result, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
