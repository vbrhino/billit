import { BillitClient } from "../src/api/client.js";
import { getBillitConfig } from "../src/config.js";

function itemCount(result) {
  if (Array.isArray(result?.Items)) {
    return result.Items.length;
  }

  if (Array.isArray(result)) {
    return result.length;
  }

  return 0;
}

async function main() {
  const config = getBillitConfig();
  const client = new BillitClient(config);
  const accountInfo = await client.request("GET", "/v1/account/accountInformation");
  const companies = Array.isArray(accountInfo?.Companies) ? accountInfo.Companies : [];

  console.log(`Companies available: ${companies.length}`);

  if (!config.partyId && companies.length > 1) {
    console.log("Multiple companies detected and BILLIT_PARTY_ID is not set.");
    console.log("Set BILLIT_PARTY_ID first or use billit_get_account_info in the MCP client to choose a company_id.");
    return;
  }

  const [transactions, orders, parties] = await Promise.all([
    client.request("GET", "/v1/financialTransactions?$top=1&$orderby=ValueDate%20desc"),
    client.request("GET", "/v1/orders?$top=1&$orderby=LastModified%20desc"),
    client.request("GET", "/v1/parties?$top=1"),
  ]);

  console.log(`financial transactions query ok: ${itemCount(transactions)} row(s) returned`);
  console.log(`orders query ok: ${itemCount(orders)} row(s) returned`);
  console.log(`parties query ok: ${itemCount(parties)} row(s) returned`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
