import { z } from "zod";
import { companyId, respondJson } from "./utils.js";

export function registerAccountTools(server, client) {
  server.tool(
    "billit_get_account_info",
    "Read-only. Get account and company information for the authenticated Billit API key. Call this first when BILLIT_PARTY_ID is not set so you can discover the available PartyIDs.",
    {},
    async () => respondJson(await client.request("GET", "/v1/account/accountInformation")),
  );

  server.tool(
    "billit_search_company",
    "Read-only. Search the Belgian company database by company name, VAT number, or enterprise number before linking or matching a company.",
    {
      keywords: z.string().describe("Company name, VAT number, or enterprise number to search for."),
    },
    async ({ keywords }) => respondJson(
      await client.request("GET", `/v1/misc/companysearch/${encodeURIComponent(keywords)}`),
    ),
  );

  server.tool(
    "billit_list_typecodes",
    "Read-only. List valid Billit type codes such as VAT rates, currencies, units, or languages.",
    {
      type_code_type: z.string().describe("Type code category, for example VATRate, Currency, Unit, or Language."),
    },
    async ({ type_code_type }) => respondJson(
      await client.request("GET", `/v1/misc/typecodes/${encodeURIComponent(type_code_type)}`),
    ),
  );
}
