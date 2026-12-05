// Runs the MCP server over stdio for a local MCP client (Manus stdio connector).
// stdout carries protocol frames only; diagnostics go to stderr.
// Usage: node --env-file=.env node_modules/tsx/dist/cli.mjs scripts/mcp-stdio.ts
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";

import { buildMcpServer } from "../src/features/mcp/server";

async function main() {
  const server = buildMcpServer();
  await server.connect(new StdioServerTransport());
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
