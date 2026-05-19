#!/usr/bin/env node
// Newsletter hero generator — local MCP server.
//
// Runs on the user's Mac (NOT in the Cowork sandbox). The Claude desktop app
// spawns this process when the newsletter-hero plugin is enabled, and talks
// to it over stdio. Outbound HTTPS from this process goes through the host's
// network stack — Gemini is reachable here even though it's not from Cowork's
// internal bash sandbox.
//
// Tool exposed: generate_hero_image(prompt, slug) -> writes PNG to
// ~/Downloads/Newsletter Heroes/.

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, ".env") });

// PNGs land in the user's Downloads folder under a tidy subfolder.
// Override with HERO_OUTPUT_DIR in .env if you want a different location.
const OUTPUTS_DIR =
  process.env.HERO_OUTPUT_DIR ||
  path.join(os.homedir(), "Downloads", "Newsletter Heroes");
const MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash-image";

// API key resolution order (first match wins):
//   1. api_key parameter passed by the caller (preferred — comes from
//      the Cowork project's custom instructions, which is where the team
//      stores the shared key).
//   2. GEMINI_API_KEY in the process env (set by .env file in mcp-server/
//      for local development; not present on installed plugins from a public
//      repo).
// If neither is available the tool call returns a clear error so the skill
// can ask the user to add the key to their project instructions.
const FALLBACK_API_KEY = process.env.GEMINI_API_KEY || null;

const server = new Server(
  { name: "newsletter-hero", version: "1.0.0" },
  { capabilities: { tools: {} } }
);

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: "generate_hero_image",
      description:
        "Generate a 16:9 hero image for the newsletter via Gemini 2.5 Flash Image. " +
        "Saves the PNG to ~/Downloads/Newsletter Heroes/ and returns the absolute path. " +
        "The prompt MUST already follow the newsletter style guide (see SKILL.md) — " +
        "this tool does not transform the prompt, it just renders it.",
      inputSchema: {
        type: "object",
        properties: {
          prompt: {
            type: "string",
            description:
              "The full image prompt. Should be 2-4 sentences, end with the required style phrases, and the required negative constraints. See SKILL.md.",
          },
          slug: {
            type: "string",
            description:
              "Short kebab-case slug for the filename. 2-4 words. Examples: 'sprinklers-to-ai', 'momentum', 'signal-vs-noise'.",
          },
          api_key: {
            type: "string",
            description:
              "Gemini API key. Required if GEMINI_API_KEY isn't set in the server's process env. The skill reads this from the Cowork project's custom instructions and passes it on every call.",
          },
        },
        required: ["prompt", "slug"],
      },
    },
  ],
}));

function sanitizeSlug(slug) {
  return (
    (slug || "hero")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "hero"
  );
}

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

async function callGemini(prompt, apiKey) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;
  const body = {
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    generationConfig: { responseModalities: ["IMAGE"] },
  };
  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify(body),
  });
  const raw = await res.text();
  if (!res.ok) {
    throw new Error(`Gemini API ${res.status}: ${raw.slice(0, 800)}`);
  }
  let json;
  try {
    json = JSON.parse(raw);
  } catch (e) {
    throw new Error(`Gemini returned non-JSON: ${raw.slice(0, 400)}`);
  }
  const parts = json?.candidates?.[0]?.content?.parts ?? [];
  const imagePart = parts.find((p) => p?.inlineData?.data);
  if (!imagePart) {
    const textBack =
      parts.find((p) => typeof p?.text === "string")?.text ?? "(no text)";
    throw new Error(
      `Gemini returned no image. Text response: ${textBack.slice(0, 400)}`
    );
  }
  return Buffer.from(imagePart.inlineData.data, "base64");
}

server.setRequestHandler(CallToolRequestSchema, async (req) => {
  if (req.params.name !== "generate_hero_image") {
    return {
      isError: true,
      content: [
        { type: "text", text: `Unknown tool: ${req.params.name}` },
      ],
    };
  }

  const { prompt, slug, api_key } = req.params.arguments ?? {};
  if (!prompt || typeof prompt !== "string") {
    return {
      isError: true,
      content: [{ type: "text", text: "Missing 'prompt' string argument." }],
    };
  }

  const effectiveKey = api_key || FALLBACK_API_KEY;
  if (!effectiveKey) {
    return {
      isError: true,
      content: [
        {
          type: "text",
          text:
            "No Gemini API key. The team's shared key should be in this " +
            "Cowork project's custom instructions, and the skill passes it " +
            "as the api_key parameter. Ask your team lead for the instructions block " +
            "and paste it into your project's instructions field.",
        },
      ],
    };
  }

  try {
    const png = await callGemini(prompt, effectiveKey);
    if (png.length < 1000) {
      throw new Error(
        `Decoded PNG suspiciously small (${png.length} bytes).`
      );
    }
    await fs.mkdir(OUTPUTS_DIR, { recursive: true });
    const filename = `hero-${todayISO()}-${sanitizeSlug(slug)}.png`;
    const outputPath = path.join(OUTPUTS_DIR, filename);
    await fs.writeFile(outputPath, png);
    return {
      content: [
        {
          type: "text",
          text: `Saved ${png.length} bytes to ${outputPath}`,
        },
      ],
    };
  } catch (err) {
    return {
      isError: true,
      content: [
        {
          type: "text",
          text: `Failed to render: ${err.message}`,
        },
      ],
    };
  }
});

const transport = new StdioServerTransport();
await server.connect(transport);
console.error("[newsletter-hero-mcp] ready");
