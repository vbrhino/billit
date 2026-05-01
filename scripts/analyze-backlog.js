import { BillitClient } from "../src/api/client.js";
import { getBillitConfig } from "../src/config.js";
import {
  amount,
  countBy,
  currentYearStart,
  dateGapDays,
  dateOnly,
  directionForTransaction,
  fetchAll,
} from "./lib/backlog-utils.js";

function partyKey(order) {
  return order?.CounterParty?.VATNumber || order?.CounterParty?.DisplayName || "unknown";
}

async function main() {
  const startDate = process.argv[2] || currentYearStart();
  const client = new BillitClient(getBillitConfig());
  const accountInfo = await client.request("GET", "/v1/account/accountInformation");
  const companies = Array.isArray(accountInfo?.Companies) ? accountInfo.Companies : [];

  if (companies.length > 1 && !process.env.BILLIT_PARTY_ID?.trim()) {
    console.log(JSON.stringify({
      error: "Multiple companies detected and BILLIT_PARTY_ID is not set.",
      companies: companies.length,
    }, null, 2));
    process.exit(1);
  }

  const startDateTime = `${startDate}T00:00:00`;
  const transactionFilter = encodeURIComponent(`ValueDate ge datetime'${startDateTime}'`);
  const orderFilter = encodeURIComponent(`OrderType eq 'Invoice' and OrderDate ge datetime'${startDateTime}'`);

  const [transactions, orders] = await Promise.all([
    fetchAll(client, `/v1/financialTransactions?$filter=${transactionFilter}&$orderby=ValueDate desc`),
    fetchAll(client, `/v1/orders?$filter=${orderFilter}&$orderby=OrderDate desc`),
  ]);

  const assignedTransactions = transactions.filter((transaction) => Array.isArray(transaction.AssignedEntities) && transaction.AssignedEntities.length > 0);
  const unresolvedTransactions = transactions.filter((transaction) => !Array.isArray(transaction.AssignedEntities) || transaction.AssignedEntities.length === 0);
  const noteTransactions = transactions.filter((transaction) => String(transaction.Note ?? "").trim() !== "");
  const unpaidOrders = orders.filter((order) => order.Paid !== true);

  const ordersById = new Map(orders.map((order) => [Number(order.OrderID), order]));
  const partyCounts = new Map();
  for (const order of orders) {
    const key = partyKey(order);
    partyCounts.set(key, (partyCounts.get(key) ?? 0) + 1);
  }

  const recurringParties = [...partyCounts.entries()].filter(([, count]) => count >= 3).length;

  const recurringMonthlyLikeParties = (() => {
    const grouped = new Map();
    for (const order of orders) {
      const key = partyKey(order);
      const dates = grouped.get(key) ?? [];
      dates.push(dateOnly(order.OrderDate));
      grouped.set(key, dates);
    }

    let total = 0;
    for (const dates of grouped.values()) {
      if (dates.length < 3) {
        continue;
      }

      const timestamps = dates
        .map((value) => new Date(value).getTime())
        .filter((value) => Number.isFinite(value))
        .sort((a, b) => a - b);

      if (timestamps.length < 3) {
        continue;
      }

      const gaps = timestamps.slice(1).map((value, index) => Math.round((value - timestamps[index]) / 86400000));
      const monthlyLike = gaps.filter((gap) => gap >= 25 && gap <= 35);
      if (monthlyLike.length >= Math.max(2, gaps.length - 1)) {
        total += 1;
      }
    }

    return total;
  })();

  const repeatedExactAmountParties = (() => {
    let total = 0;
    const grouped = new Map();
    for (const order of orders) {
      const key = partyKey(order);
      const amounts = grouped.get(key) ?? [];
      amounts.push(amount(order.TotalIncl).toFixed(2));
      grouped.set(key, amounts);
    }

    for (const amounts of grouped.values()) {
      const counts = new Map();
      for (const value of amounts) {
        counts.set(value, (counts.get(value) ?? 0) + 1);
      }
      if ([...counts.values()].some((count) => count >= 2)) {
        total += 1;
      }
    }

    return total;
  })();

  const entityTypeCounts = countBy(
    assignedTransactions.flatMap((transaction) => Array.isArray(transaction.AssignedEntities) ? transaction.AssignedEntities : []),
    (entity) => entity.EntityType || "unknown",
  );

  const assignmentCountHistogram = countBy(transactions, (transaction) => String(Array.isArray(transaction.AssignedEntities) ? transaction.AssignedEntities.length : 0));

  let linkedOrderAssignments = 0;
  let exactAmountMatches = 0;
  let noteContainsOrderNumber = 0;
  let recurringPartyAssignments = 0;
  let gap0to14 = 0;
  let gap15to45 = 0;
  let gapOver45 = 0;

  for (const transaction of assignedTransactions) {
    for (const entity of transaction.AssignedEntities) {
      const order = ordersById.get(Number(entity.EntityID));
      if (!order) {
        continue;
      }

      linkedOrderAssignments += 1;

      const transactionAmount = amount(transaction.TotalAmount);
      const orderAmount = amount(order.TotalIncl);
      const assignedAmount = amount(entity.AssignedAmount);
      if (Math.abs(transactionAmount - orderAmount) < 0.01 || Math.abs(assignedAmount - orderAmount) < 0.01) {
        exactAmountMatches += 1;
      }

      const note = String(transaction.Note ?? "").toUpperCase();
      const orderNumber = String(order.OrderNumber ?? "").toUpperCase();
      if (orderNumber && note.includes(orderNumber)) {
        noteContainsOrderNumber += 1;
      }

      if ((partyCounts.get(partyKey(order)) ?? 0) >= 3) {
        recurringPartyAssignments += 1;
      }

      const gap = dateGapDays(transaction.ValueDate, order.OrderDate);
      if (gap === null) {
        continue;
      }

      if (gap <= 14) {
        gap0to14 += 1;
      } else if (gap <= 45) {
        gap15to45 += 1;
      } else {
        gapOver45 += 1;
      }
    }
  }

  let uniqueStrong = 0;
  let ambiguousStrong = 0;
  let noStrong = 0;

  for (const transaction of unresolvedTransactions) {
    const expectedDirection = directionForTransaction(transaction);
    const transactionAmount = amount(transaction.TotalAmount);

    const candidates = unpaidOrders.filter((order) => {
      if (expectedDirection && order.OrderDirection !== expectedDirection) {
        return false;
      }

      if (Math.abs(transactionAmount - amount(order.TotalIncl)) >= 0.01) {
        return false;
      }

      const gap = dateGapDays(transaction.ValueDate, order.OrderDate);
      return gap !== null && gap <= 45;
    });

    if (candidates.length === 1) {
      uniqueStrong += 1;
    } else if (candidates.length > 1) {
      ambiguousStrong += 1;
    } else {
      noStrong += 1;
    }
  }

  const summary = {
    period: {
      startDate,
      companyCount: companies.length,
    },
    transactions: {
      total: transactions.length,
      unresolved: unresolvedTransactions.length,
      withAssignedEntities: assignedTransactions.length,
      withNotes: noteTransactions.length,
      byType: countBy(transactions, (transaction) => transaction.TransactionType || "unknown"),
      assignmentCountHistogram,
      assignedEntityTypes: entityTypeCounts,
    },
    orders: {
      totalInvoices: orders.length,
      unpaidInvoices: unpaidOrders.length,
      byDirection: countBy(orders, (order) => order.OrderDirection || "unknown"),
      byPaidStatus: {
        paid: orders.filter((order) => order.Paid === true).length,
        unpaid: unpaidOrders.length,
      },
      recurringPartiesAtLeast3Invoices: recurringParties,
      recurringMonthlyLikeParties,
      partiesWithRepeatedExactAmounts: repeatedExactAmountParties,
    },
    historicalHeuristics: {
      linkedOrderAssignments,
      exactAmountMatches,
      noteContainsOrderNumber,
      recurringPartyAssignments,
      dateGapDays: {
        "0-14": gap0to14,
        "15-45": gap15to45,
        "46+": gapOver45,
      },
    },
    unresolvedBacklogEstimate: {
      uniqueExactAmountWithin45DaysSameDirection: uniqueStrong,
      ambiguousExactAmountWithin45DaysSameDirection: ambiguousStrong,
      noStrongInvoiceCandidate: noStrong,
    },
  };

  console.log(JSON.stringify(summary, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
