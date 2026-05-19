# newsletter-hero

A Claude desktop plugin that generates 16:9 hero images for a newsletter via Gemini 2.5 Flash Image.

The plugin bundles a local MCP server (Node) that renders prompts on the user's Mac. **The brand style guide and the Gemini API key are supplied at runtime from a shared Claude team project's Instructions** — they're not in this repo. That keeps this repo public-safe and lets each team customize the style guide without touching the plugin. Per-team setup is one-time, owned by the team lead; teammates just accept a project invite and install the plugin.

## Install

Setup is owned by the team lead and lives in the shared Claude project. Teammates accept the project invite, run two slash commands to install the plugin, and restart Claude.

## What's in this repo

```
.
├── README.md
├── .claude-plugin/marketplace.json              ← marketplace manifest
└── plugins/newsletter-hero/                     ← the plugin
    ├── .claude-plugin/plugin.json               ← plugin manifest (declares the bundled MCP)
    ├── skills/newsletter-hero/SKILL.md          ← skill logic; reads style guide from project context
    └── mcp-server/
        ├── server.js                            ← MCP server; takes api_key as a tool param
        ├── package.json
        └── node_modules/                        ← committed for zero-setup install
```

## How the team context works

The plugin itself is brand-agnostic and ships from this repo. Each team that uses it maintains a **shared Claude project** (Team or Enterprise plan) called something like *Newsletter Image Generator*. That project's Instructions hold:

- The team's Gemini API key as `GEMINI_API_KEY: AIza...`
- The brand style guide (palette, aesthetic, required phrases, negative constraints) — or, alternately, the style guide is attached as a `style-guide.md` knowledge file in the project.

Teammates run `/newsletter-hero` from a chat inside that shared project. The project's Instructions and Knowledge are already in Claude's context, so the skill applies them without any per-teammate paste step.

## License

Internal use; private team tool.
