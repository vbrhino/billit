#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { BillitClient } from "./api/client.js";
import { getBillitConfig } from "./config.js";
import { registerAccountTools } from "./tools/account.js";
import { registerFinancialTools } from "./tools/financial.js";
import { registerOrderTools } from "./tools/orders.js";
import { registerPartyTools } from "./tools/parties.js";

const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));

async function main() {
  const client = new BillitClient(getBillitConfig());
  const server = new McpServer({
    name: "billit-readonly-mcp",
    version: pkg.version,
  });

  registerAccountTools(server, client);
  registerPartyTools(server, client);
  registerOrderTools(server, client);
  registerFinancialTools(server, client);

  await server.connect(new StdioServerTransport());
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
