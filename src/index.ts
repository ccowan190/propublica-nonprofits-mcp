#!/usr/bin/env node

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const BASE_URL = "https://projects.propublica.org/nonprofits/api/v2";

const server = new McpServer({
  name: "propublica-nonprofits",
  version: "1.0.0",
});

server.tool(
  "search_nonprofits",
  "Search for nonprofit organizations in the ProPublica Nonprofit Explorer. Supports keyword search by name/city, filtering by state, NTEE category, and 501(c) subsection code.",
  {
    query: z.string().optional().describe("Keyword search (organization name, city). Supports exact phrases (\"\"), required terms (+), exclusions (-)"),
    state: z.string().length(2).optional().describe("Two-letter state postal code, or ZZ for foreign entities"),
    ntee: z.number().int().min(1).max(10).optional().describe("NTEE category code (1-10)"),
    c_code: z.number().int().optional().describe("501(c) subsection code"),
    page: z.number().int().min(0).optional().describe("Page number (0-indexed, default 0)"),
  },
  async ({ query, state, ntee, c_code, page }) => {
    const params = new URLSearchParams();
    if (query) params.set("q", query);
    if (state) params.set("state[id]", state);
    if (ntee) params.set("ntee[id]", String(ntee));
    if (c_code) params.set("c_code[id]", String(c_code));
    if (page !== undefined) params.set("page", String(page));

    const url = `${BASE_URL}/search.json?${params}`;
    const res = await fetch(url);

    if (!res.ok) {
      return { content: [{ type: "text", text: `API error: ${res.status} ${res.statusText}` }], isError: true };
    }

    const data = await res.json();
    return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
  }
);

server.tool(
  "get_nonprofit",
  "Get detailed information about a specific nonprofit organization by its EIN (Employer Identification Number), including financial data from tax filings.",
  {
    ein: z.string().describe("Employer Identification Number (e.g. '131837418')"),
  },
  async ({ ein }) => {
    const url = `${BASE_URL}/organizations/${encodeURIComponent(ein)}.json`;
    const res = await fetch(url);

    if (!res.ok) {
      return { content: [{ type: "text", text: `API error: ${res.status} ${res.statusText}` }], isError: true };
    }

    const data = await res.json();
    return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
  }
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("ProPublica Nonprofits MCP Server running on stdio");
}

main().catch((error) => {
  console.error("Fatal error:", error);
  process.exit(1);
});
