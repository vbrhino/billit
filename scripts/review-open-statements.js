import { BillitClient } from "../src/api/client.js";
import { getBillitConfig } from "../src/config.js";
import {
  amount,
  countBy,
  dateGapDays,
  dateOnly,
  directionForTransaction,
  fetchAll,
} from "./lib/backlog-utils.js";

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

function buildInvoiceReviewItem(transaction, order, bucket, confidence) {
  return {
    bucket,
    confidence,
    transactionId: transaction.BankAccountTransactionID,
    date: dateOnly(transaction.ValueDate),
    amount: Number(amount(transaction.TotalAmount).toFixed(2)),
    direction: transaction.TransactionType,
    note: String(transaction.Note ?? "").slice(0, 120),
    suggestedOrder: {
      orderId: order.OrderID,
      orderNumber: order.OrderNumber,
      counterparty: order?.CounterParty?.DisplayName || order?.CounterParty?.VATNumber || "unknown",
      orderDate: dateOnly(order.OrderDate),
      gapDays: dateGapDays(transaction.ValueDate, order.OrderDate),
      orderAmount: Number(amount(order.TotalIncl).toFixed(2)),
    },
  };
}

function buildHistoricalReviewItem(transaction, suggestion) {
  return {
    bucket: "historical_counterparty_hint",
    confidence: suggestion.score >= 18 ? "medium" : "low",
    transactionId: transaction.BankAccountTransactionID,
    date: dateOnly(transaction.ValueDate),
    amount: Number(amount(transaction.TotalAmount).toFixed(2)),
    direction: transaction.TransactionType,
    note: String(transaction.Note ?? "").slice(0, 120),
    suggestedCounterparty: suggestion.party,
    matchedTokens: suggestion.matchedTokens,
    score: suggestion.score,
  };
}

async function main() {
  const client = new BillitClient(getBillitConfig());
  const accountInfo = await client.request("GET", "/v1/account/accountInformation");
  const companies = Array.isArray(accountInfo?.Companies) ? accountInfo.Companies : [];

  const [transactions, orders] = await Promise.all([
    fetchAll(client, "/v1/financialTransactions?$orderby=ValueDate desc"),
    fetchAll(client, `/v1/orders?$filter=${encodeURIComponent("OrderType eq 'Invoice'")}&$orderby=OrderDate desc`),
  ]);

  const orderById = new Map(orders.map((order) => [Number(order.OrderID), order]));
  const unpaidOrders = orders.filter((order) => order.Paid !== true);
  const unresolvedTransactions = transactions.filter((transaction) => !Array.isArray(transaction.AssignedEntities) || transaction.AssignedEntities.length === 0);
  const tokenToParties = buildHistoricalNoteModel(transactions, orderById);

  const reviewItems = [];

  for (const transaction of unresolvedTransactions) {
    const expectedDirection = directionForTransaction(transaction);
    const transactionAmount = amount(transaction.TotalAmount);

    const invoiceCandidates = unpaidOrders.filter((order) => {
      if (expectedDirection && order.OrderDirection !== expectedDirection) {
        return false;
      }

      if (Math.abs(transactionAmount - amount(order.TotalIncl)) >= 0.01) {
        return false;
      }

      const gap = dateGapDays(transaction.ValueDate, order.OrderDate);
      return gap !== null && gap <= 45;
    });

    if (invoiceCandidates.length === 1) {
      const [order] = invoiceCandidates;
      const gap = dateGapDays(transaction.ValueDate, order.OrderDate);
      const confidence = gap !== null && gap <= 14 ? "high" : "medium";
      const bucket = confidence === "high" ? "invoice_candidate_high" : "invoice_candidate_medium";
      reviewItems.push(buildInvoiceReviewItem(transaction, order, bucket, confidence));
      continue;
    }

    if (invoiceCandidates.length > 1) {
      reviewItems.push({
        bucket: "invoice_candidate_ambiguous",
        confidence: "manual_review",
        transactionId: transaction.BankAccountTransactionID,
        date: dateOnly(transaction.ValueDate),
        amount: Number(transactionAmount.toFixed(2)),
        direction: transaction.TransactionType,
        note: String(transaction.Note ?? "").slice(0, 120),
        candidateOrders: invoiceCandidates.slice(0, 5).map((order) => ({
          orderId: order.OrderID,
          orderNumber: order.OrderNumber,
          counterparty: order?.CounterParty?.DisplayName || order?.CounterParty?.VATNumber || "unknown",
          orderDate: dateOnly(order.OrderDate),
          gapDays: dateGapDays(transaction.ValueDate, order.OrderDate),
        })),
      });
      continue;
    }

    const suggestions = suggestHistoricalParties(transaction.Note, tokenToParties);
    const [topSuggestion, secondSuggestion] = suggestions;
    if (topSuggestion && topSuggestion.score >= 12 && (!secondSuggestion || topSuggestion.score >= secondSuggestion.score * 1.5)) {
      reviewItems.push(buildHistoricalReviewItem(transaction, topSuggestion));
      continue;
    }

    reviewItems.push({
      bucket: String(transaction.Note ?? "").trim() === "" ? "manual_review_no_note" : "manual_review_unclassified",
      confidence: "manual_review",
      transactionId: transaction.BankAccountTransactionID,
      date: dateOnly(transaction.ValueDate),
      amount: Number(transactionAmount.toFixed(2)),
      direction: transaction.TransactionType,
      note: String(transaction.Note ?? "").slice(0, 120),
    });
  }

  const byBucket = countBy(reviewItems, (item) => item.bucket);
  const historicalGroups = new Map();
  for (const item of reviewItems.filter((entry) => entry.bucket === "historical_counterparty_hint")) {
    const key = item.suggestedCounterparty;
    const group = historicalGroups.get(key) ?? {
      suggestedCounterparty: key,
      count: 0,
      totalAmount: 0,
      sampleTransactionIds: [],
    };
    group.count += 1;
    group.totalAmount += item.amount;
    if (group.sampleTransactionIds.length < 5) {
      group.sampleTransactionIds.push(item.transactionId);
    }
    historicalGroups.set(key, group);
  }

  const result = {
    summary: {
      companyCount: companies.length,
      openTransactions: unresolvedTransactions.length,
      openTransactionsByYear: countBy(unresolvedTransactions, (transaction) => dateOnly(transaction.ValueDate).slice(0, 4) || "unknown"),
      withNotes: unresolvedTransactions.filter((transaction) => String(transaction.Note ?? "").trim() !== "").length,
      withoutNotes: unresolvedTransactions.filter((transaction) => String(transaction.Note ?? "").trim() === "").length,
      buckets: byBucket,
    },
    invoiceCandidates: {
      high: reviewItems.filter((item) => item.bucket === "invoice_candidate_high").slice(0, 10),
      medium: reviewItems.filter((item) => item.bucket === "invoice_candidate_medium").slice(0, 10),
      ambiguous: reviewItems.filter((item) => item.bucket === "invoice_candidate_ambiguous").slice(0, 10),
    },
    topHistoricalCounterparties: [...historicalGroups.values()]
      .map((group) => ({
        ...group,
        totalAmount: Number(group.totalAmount.toFixed(2)),
      }))
      .sort((left, right) => right.count - left.count || right.totalAmount - left.totalAmount)
      .slice(0, 15),
    latestReviewItems: reviewItems.slice(0, 25),
  };

  console.log(JSON.stringify(result, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
