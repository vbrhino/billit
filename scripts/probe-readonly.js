import { BillitClient } from "../src/api/client.js";
import { getBillitConfig } from "../src/config.js";

async function main() {
  const client = new BillitClient(getBillitConfig());
  const accountInfo = await client.request("GET", "/v1/account/accountInformation");
  const companies = Array.isArray(accountInfo?.Companies) ? accountInfo.Companies : [];

  console.log("Billit credentials loaded successfully.");
  console.log(`Available companies: ${companies.length}`);

  if (process.env.BILLIT_PARTY_ID?.trim()) {
    console.log("Default BILLIT_PARTY_ID is configured.");
  } else if (companies.length === 1) {
    console.log("Single company detected. BILLIT_PARTY_ID can stay empty for now.");
  } else if (companies.length > 1) {
    console.log("Multiple companies detected. Use billit_get_account_info first and choose a company_id intentionally.");
  } else {
    console.log("No companies were returned by the account info endpoint.");
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
