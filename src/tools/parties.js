import { z } from "zod";
import { companyId, respondJson } from "./utils.js";

export function registerPartyTools(server, client) {
  server.tool(
    "billit_list_parties",
    "Read-only. List customers and suppliers in Billit. Supports party type shortcuts, raw OData filters, full-text search, and ordering.",
    {
      party_type: z.enum(["Customer", "Supplier", "Both"]).optional()
        .describe("Shortcut party type filter."),
      filter: z.string().optional()
        .describe("Additional raw OData filter expression."),
      orderby: z.string().optional()
        .describe("OData order by expression."),
      search: z.string().optional()
        .describe("Full-text search on party name, VAT number, or email."),
      top: z.coerce.number().optional()
        .describe("Maximum results to return, up to 120."),
      skip: z.coerce.number().optional()
        .describe("Number of records to skip."),
      company_id: companyId,
    },
    async ({ party_type, filter, orderby, search, top, skip, company_id }) => {
      const filters = [];
      if (party_type && !(filter && /PartyType/i.test(filter))) {
        filters.push(`PartyType eq '${party_type}'`);
      }
      if (filter) {
        filters.push(filter);
      }

      const params = new URLSearchParams();
      if (filters.length > 0) {
        params.set("$filter", filters.join(" and "));
      }
      if (orderby) {
        params.set("$orderby", orderby);
      }
      if (search) {
        params.set("fullTextSearch", search);
      }
      if (top !== undefined) {
        params.set("$top", String(top));
      }
      if (skip !== undefined) {
        params.set("$skip", String(skip));
      }

      const query = params.toString();
      const path = query ? `/v1/parties?${query}` : "/v1/parties";
      return respondJson(await client.request("GET", path, undefined, company_id));
    },
  );

  server.tool(
    "billit_get_party",
    "Read-only. Get full details of a Billit party, including contact data, addresses, identifiers, and bank details.",
    {
      party_id: z.coerce.number().describe("Numeric party ID from billit_list_parties."),
      company_id: companyId,
    },
    async ({ party_id, company_id }) => respondJson(
      await client.request("GET", `/v1/parties/${party_id}`, undefined, company_id),
    ),
  );
}
