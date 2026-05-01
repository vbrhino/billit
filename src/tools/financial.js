import { z } from "zod";
import { companyId, respondJson } from "./utils.js";

export function registerFinancialTools(server, client) {
  server.tool(
    "billit_list_financial_transactions",
    "Read-only. List Billit financial transactions such as bank transactions and payments. Supports full-text search, raw OData filters, ordering, and pagination.",
    {
      search: z.string().optional()
        .describe("Full-text search on transaction description, reference, or amount."),
      filter: z.string().optional()
        .describe("Raw OData filter expression."),
      orderby: z.string().optional()
        .describe("OData order by expression."),
      top: z.coerce.number().optional()
        .describe("Maximum results to return, up to 120."),
      skip: z.coerce.number().optional()
        .describe("Number of records to skip."),
      company_id: companyId,
    },
    async ({ search, filter, orderby, top, skip, company_id }) => {
      const params = new URLSearchParams();
      if (search) {
        params.set("fullTextSearch", search);
      }
      if (filter) {
        params.set("$filter", filter);
      }
      if (orderby) {
        params.set("$orderby", orderby);
      }
      if (top !== undefined) {
        params.set("$top", String(top));
      }
      if (skip !== undefined) {
        params.set("$skip", String(skip));
      }

      const query = params.toString();
      const path = query ? `/v1/financialTransactions?${query}` : "/v1/financialTransactions";
      return respondJson(await client.request("GET", path, undefined, company_id));
    },
  );

  server.tool(
    "billit_list_reports",
    "Read-only. List available Billit reports such as VAT and sales reports.",
    {
      orderby: z.string().optional()
        .describe("OData order by expression."),
      top: z.coerce.number().optional()
        .describe("Maximum results to return, up to 120."),
      skip: z.coerce.number().optional()
        .describe("Number of records to skip."),
      company_id: companyId,
    },
    async ({ orderby, top, skip, company_id }) => {
      const params = new URLSearchParams();
      if (orderby) {
        params.set("$orderby", orderby);
      }
      if (top !== undefined) {
        params.set("$top", String(top));
      }
      if (skip !== undefined) {
        params.set("$skip", String(skip));
      }

      const query = params.toString();
      const path = query ? `/v1/reports?${query}` : "/v1/reports";
      return respondJson(await client.request("GET", path, undefined, company_id));
    },
  );

  server.tool(
    "billit_get_report",
    "Read-only. Get the contents of a specific Billit report.",
    {
      report_id: z.coerce.number().describe("Numeric report ID from billit_list_reports."),
      company_id: companyId,
    },
    async ({ report_id, company_id }) => respondJson(
      await client.request("GET", `/v1/reports/${report_id}`, undefined, company_id),
    ),
  );
}
