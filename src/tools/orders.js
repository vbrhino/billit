import { z } from "zod";
import { companyId, coerceBool, respondJson } from "./utils.js";

export function registerOrderTools(server, client) {
  server.tool(
    "billit_list_orders",
    "Read-only. List Billit orders such as outgoing invoices, incoming invoices, credit notes, and offers. Use direction='Income' for sales documents and direction='Cost' for purchase documents.",
    {
      direction: z.enum(["Income", "Cost"]).optional()
        .describe("Income = outgoing sales documents, Cost = incoming supplier documents."),
      order_type: z.enum(["Invoice", "CreditNote", "Offer"]).optional()
        .describe("Optional Billit order type filter."),
      modified_after: z.string().optional()
        .describe("ISO date-time string used in an OData filter on LastModified."),
      approval_status: z.enum(["none", "approved", "rejected"]).optional()
        .describe("Optional approval status filter."),
      paid: coerceBool.describe("Optional payment status filter."),
      search: z.string().optional()
        .describe("Full-text search across order fields."),
      filter: z.string().optional()
        .describe("Additional raw OData filter expression."),
      orderby: z.string().optional()
        .describe("OData order by expression."),
      top: z.coerce.number().optional()
        .describe("Maximum results to return, up to 120."),
      skip: z.coerce.number().optional()
        .describe("Number of records to skip."),
      company_id: companyId,
    },
    async ({ direction, order_type, modified_after, approval_status, paid, search, filter, orderby, top, skip, company_id }) => {
      const filters = [];
      if (direction) {
        filters.push(`OrderDirection eq '${direction}'`);
      }
      if (order_type) {
        filters.push(`OrderType eq '${order_type}'`);
      }
      if (modified_after) {
        filters.push(`LastModified ge datetime'${modified_after}'`);
      }
      if (approval_status) {
        filters.push(`ApprovalStatus eq '${approval_status}'`);
      }
      if (paid !== undefined) {
        filters.push(`Paid eq ${paid}`);
      }
      if (filter) {
        filters.push(filter);
      }

      const params = new URLSearchParams();
      if (filters.length > 0) {
        params.set("$filter", filters.join(" and "));
      }
      if (search) {
        params.set("fullTextSearch", search);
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
      const path = query ? `/v1/orders?${query}` : "/v1/orders";
      return respondJson(await client.request("GET", path, undefined, company_id));
    },
  );

  server.tool(
    "billit_get_order",
    "Read-only. Get the full details of a single Billit order, including lines, party information, totals, and payment status.",
    {
      order_id: z.coerce.number().describe("Numeric order ID from billit_list_orders."),
      company_id: companyId,
    },
    async ({ order_id, company_id }) => respondJson(
      await client.request("GET", `/v1/orders/${order_id}`, undefined, company_id),
    ),
  );
}
