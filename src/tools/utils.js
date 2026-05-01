import { z } from "zod";

export function respond(text) {
  return {
    content: [{ type: "text", text }],
  };
}

export function respondJson(data) {
  return respond(JSON.stringify(data, null, 2));
}

export const companyId = z.coerce.number().optional()
  .describe("Billit PartyID of the company to act as. If not set, uses BILLIT_PARTY_ID from env. If that is empty, call billit_get_account_info first to discover the available companies.");

export const coerceBool = z.union([
  z.boolean(),
  z.enum(["true", "false"]).transform((value) => value === "true"),
]).optional();
