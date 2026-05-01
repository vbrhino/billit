export const pageSize = 120;

export async function fetchAll(client, basePath, itemsPath = "Items") {
  const all = [];
  let skip = 0;

  while (true) {
    const separator = basePath.includes("?") ? "&" : "?";
    const path = `${basePath}${separator}$top=${pageSize}&$skip=${skip}`;
    const result = await client.request("GET", path);
    const items = Array.isArray(result?.[itemsPath]) ? result[itemsPath] : Array.isArray(result) ? result : [];
    all.push(...items);

    if (items.length < pageSize) {
      break;
    }

    skip += pageSize;
  }

  return all;
}

export function directionForTransaction(transaction) {
  if (transaction.TransactionType === "Credit") {
    return "Income";
  }

  if (transaction.TransactionType === "Debet") {
    return "Cost";
  }

  return null;
}

export function amount(value) {
  return Math.abs(Number(value ?? 0));
}

export function dateOnly(value) {
  return String(value ?? "").slice(0, 10);
}

export function dateGapDays(left, right) {
  const leftTime = new Date(dateOnly(left)).getTime();
  const rightTime = new Date(dateOnly(right)).getTime();
  if (!Number.isFinite(leftTime) || !Number.isFinite(rightTime)) {
    return null;
  }

  return Math.round(Math.abs(leftTime - rightTime) / 86400000);
}

export function currentYearStart() {
  return `${new Date().getFullYear()}-01-01`;
}

export function countBy(items, keyFn) {
  const counts = new Map();
  for (const item of items) {
    const key = keyFn(item);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return Object.fromEntries([...counts.entries()].sort((a, b) => String(a[0]).localeCompare(String(b[0]))));
}
