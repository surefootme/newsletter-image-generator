---
name: newsletter-hero
description: Generate a 16:9 hero image for a newsletter. Use whenever someone asks for a "newsletter hero", "hero image", "newsletter image", or hands over an article (.md/.txt) or a short concept phrase and wants a visual. Also triggered by /newsletter-hero. The brand style guide and Gemini API key live in the active Claude project's Instructions (typically a shared team project) and are already in Claude's context — no separate fetch step.
---

# Newsletter hero generator

Renders a 16:9 hero PNG. The renderer is a Gemini 2.5 Flash Image MCP server bundled with this plugin; it runs as a local subprocess on the user's Mac (not inside the Claude desktop sandbox), so Gemini is reachable. PNGs are written to `~/Downloads/Newsletter Heroes/`.

**The brand style guide and the API key are NOT in this plugin.** Both live in the shared team project — the API key in the project's Instructions, and the style guide either in the Instructions or in an attached knowledge file like `style-guide.md`. Because they're project Instructions / Knowledge for the chat you're running in, they're already in your context — there's no separate fetch step. Just locate and apply them. Don't hardcode anything brand-specific in this skill, and don't ask for the API key in chat.

## Sanity check before generating

Confirm the render tool `generate_hero_image` is available (typical full name: `mcp__newsletter_hero__generate_hero_image`, possibly with a plugin prefix). If it's missing, the plugin's bundled MCP didn't start — tell the user:

> "The plugin's renderer isn't running. Try quitting Claude completely (cmd-Q) and reopening it."

Also confirm your current context includes (a) a brand style guide — in the project Instructions or in an attached knowledge file like `style-guide.md` — and (b) a line like `GEMINI_API_KEY: AIza...` in the project Instructions. If either is missing, tell the user:

> "I'm not seeing the style guide / API key for this project. Make sure you're chatting from inside the shared **Newsletter Image Generator** project (not a general chat). If you are and still see this, ping the project owner — the Instructions or knowledge file may need an update."

Then end the turn. Don't try to proceed without both.

## 1. Get the input — always open with the dialog

If the user invoked the skill *without* already providing an article or concept, the **first thing** to do is open the source-picker dialog. Do NOT just start writing a prompt or ask in plain text — use AskUserQuestion so they get a real choice card.

Call AskUserQuestion with this shape:

```
question: "What's the hero for?"
header:   "Source"
options:
  - "Article file"
      description: "I'll read a .md or .txt article you attach next."
  - "Quick concept"
      description: "Just a phrase — momentum, steps, signal vs noise, etc."
  - "Use the article in this folder"
      description: ONLY include this option if a .md or .txt article exists at the workspace folder root (check first). Label with the article's filename.
```

Branch on the answer:

**A. "Article file"** — In your reply text, ask the user to attach the file in their next message. When they send it, read the file content, then proceed to step 2.

**B. "Quick concept"** — Open a second AskUserQuestion immediately with chip-style options drawn from the style guide's example concepts in project instructions (or sensible defaults like "Momentum", "Signal vs noise", "Compounding", "Steps / progression"). The user can also pick "Other" to type a custom phrase.

**C. "Use the article in this folder"** — Read that article file, proceed to step 2.

If the user already provided an article or named a concept in their original message, skip this dialog entirely and go to step 2.

## 2. Write the image prompt yourself

Apply the brand style guide you've been given. It's already in your context — either embedded in the project's Instructions or in an attached knowledge file (commonly `style-guide.md`). The style guide defines the palette, aesthetic, required phrases, and negative constraints; follow it exactly. Do *not* call any other model for prompt-writing — you (Claude) are the art director.

The prompt is a description of an *image*, not an essay about the topic. If you're given an article, extract the single core idea and find a visual metaphor for it. If you're given a concept phrase, the phrase *is* the metaphor — build the visual around it.

## 3. Pick a slug

2–4 kebab-case words derived from the article title or the concept. Examples: `sprinklers-to-ai`, `momentum`, `signal-vs-noise`.

## 4. Call the MCP tool

```
generate_hero_image(
  prompt:  "<your full prompt>",
  slug:    "<your slug>",
  api_key: "<key from project Instructions>"
)
```

Read `api_key` from the `GEMINI_API_KEY:` line in the project's Instructions. Pass it on every call.

The tool returns the absolute path to the saved PNG (in `~/Downloads/Newsletter Heroes/`).

## 5. Show the user

- The prompt you used (so they can iterate or copy it).
- A `computer://` link to the PNG.
- A one-line offer to regenerate with a different angle.

## When the user wants to iterate

- "Try again" / "another one" / "different angle" → fresh prompt with a different metaphor, same style guide, re-call the tool.
- "Colors are off" → re-emphasize the palette section from project instructions at the start of the next prompt.
- "Make it more X" → adjust the prompt; the style guide stays.

## Aspect ratio

Gemini 2.5 Flash Image doesn't accept an `aspectRatio` parameter, so 16:9 is enforced via the prompt text. If output drifts to square or portrait, strengthen the phrase: `wide cinematic 16:9 banner composition, full bleed, landscape orientation`.

## Cost & limits

Free up to 500 images/day on the team Gemini API key (set in the project's Instructions). The default model is `gemini-2.5-flash-image`; override via the `GEMINI_MODEL` env var on the installed plugin if needed.
