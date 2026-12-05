import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

async function main() {
  const token = process.env.MCP_API_TOKEN;
  if (!token) throw new Error("Set MCP_API_TOKEN before running this script.");

  const url = new URL(process.env.MCP_URL ?? "http://localhost:3010/api/mcp");
  const transport = new StreamableHTTPClientTransport(url, {
    requestInit: { headers: { Authorization: `Bearer ${token}` } },
  });
  const client = new Client({ name: "mcp-smoke", version: "1.0.0" });

  await client.connect(transport);
  const tools = await client.listTools();
  console.log(`tools (${tools.tools.length}): ${tools.tools.map((tool) => tool.name).join(", ")}`);

  const leads = await client.callTool({ name: "list_leads", arguments: {} });
  const text = Array.isArray(leads.content) && leads.content[0]?.type === "text" ? leads.content[0].text : "";
  console.log(`list_leads: isError=${Boolean(leads.isError)} bytes=${text.length}`);
  console.log(text.slice(0, 240));

  await client.close();
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
