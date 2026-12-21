<p align="left">
  <img src="app-icon.png" alt="Local Agent OS icon" width="88" />
</p>

# Local Agent OS

**A local-first desktop workspace where AI agents actually do the work — on your machine, with your models, against your files.**

[![Release](https://img.shields.io/github/v/release/byhsr/laos?label=release)](https://github.com/byhsr/laos/releases/latest)
[![Downloads](https://img.shields.io/github/downloads/byhsr/laos/total)](https://github.com/byhsr/laos/releases)
[![Platforms](https://img.shields.io/badge/platforms-Windows%20%7C%20macOS%20%7C%20Linux-blue)](#download)

Local Agent OS (LAOS) is a Tauri v2 app: a React chat-first interface over a Rust backend that
owns SQLite, the model providers, the tool registry, workflows, memory, and the Telegram bridge.
Everything persists locally. Cloud models are optional; API keys live in the OS credential store,
not in the UI.

It is early-stage (0.x) — the feature set moves fast.

## What it does

**Talk to agents, not dashboards**
- A calm chat shell: conversation in the centre, agent switcher and live activity panels on the
  sides, and every workspace summoned as an overlay or a card.
- Streaming replies, visible reasoning, tool calls, and a confirmation gate for anything
  destructive.
- Multiple agents with their own personas (animated avatars), models, tools, permissions, and
  memory. First-run onboarding gets one configured in four steps.

**Real tools, not demos**
- **Filesystem** read/write, **shell** commands, **web** fetch/search, and file attachments.
- **PC control** (opt-in `pc_control` permission): mouse/keyboard, screen capture, windows,
  clipboard, app launch. Windows-first.
- **Embedded browser** panel the agent can drive, and **PTY terminal** sessions bridged to chat.
- **MCP** servers — local (stdio) and remote (Streamable HTTP with OAuth) — imported as agent
  tools.
- **Integrations** catalog with OAuth and credential masking (GitHub, Notion, and friends).
- **Skills** in the Agent Skills `SKILL.md` format, importable/exportable from Workshop.

**Memory that compounds**
- Rolling context window plus background summaries, long-term facts, and an agent self-model.
- **Lumin**, the second brain: notes, todos, reminders, habits, and insights extracted from plain
  messages ("remind me to call mom tonight") — capturable from Telegram too.

**Workflows and background work**
- Canvas/Graph builder for sequential workflows, with deterministic rule checks and an LLM judge.
- Background tasks, a runs feed, notifications, OS toasts, and a reminder scheduler.
- Telegram bot bridge: tunnel, local webhook receiver, or long-poll — plus terminal relay.

**Your models**
- Local via [Ollama](https://ollama.com): `ollama:<model>`.
- Cloud: `groq:`, `openrouter:`, `openai:`, `google:`, `xai:`, `anthropic:`.
- One shared harness (HTTP client, retries, timeouts, streaming, tool-calling) for every provider.
  Token usage is tracked per run.

## Download

Installers are built by CI for Windows, macOS (Intel + Apple Silicon), and Linux on every version
tag:

**[Latest release →](https://github.com/byhsr/laos/releases/latest)**

- macOS builds are unsigned: first launch needs right-click → **Open**.
- The app checks for updates at launch and can install and restart itself (Windows/Linux; macOS
  updates stay manual).

## Run from source

Prerequisites: [Node 22+](./.nvmrc), stable Rust, the
[Tauri system dependencies](https://tauri.app/start/prerequisites/) for your OS, and
[Ollama](https://ollama.com) if you want a local model.

```bash
ollama pull qwen3:8b
npm install
npm run tauri dev
```

`npm run dev` runs Vite alone on port 1420 for UI iteration. It cannot call Tauri commands, so it
deliberately cannot execute agents.

| Command | What it does |
| --- | --- |
| `npm run tauri dev` | The real desktop app (frontend + Rust backend). |
| `npm run dev` | Vite only — UI iteration, no backend. |
| `npm run build` | `tsc -b && vite build` — typecheck + production bundle. |
| `cargo check` (in `src-tauri/`) | Typecheck the Rust backend. |

Data lives in the Tauri app data directory: `local-agent-os.sqlite3`, plus
`agents/<agentId>/{files,memory,runs,outputs}` and a generated `config.json` per agent.

## Docs

Deep dives live in [`docs/`](./docs/README.md). Start with the [docs index](./docs/README.md) for
the dev harness, ports, and maintenance map, then:

| Doc | Covers |
| --- | --- |
| [architecture.md](./docs/architecture.md) | Layers, module map, boot wiring, Tauri command surface |
| [harness.md](./docs/harness.md) | Provider calls: HTTP client, retries, streaming, token accounting |
| [tool-calls.md](./docs/tool-calls.md) | Tool registry, permission gating, the call lifecycle, confirmations |
| [mcp.md](./docs/mcp.md) | The MCP connector: servers, discovery, calls, limits |
| [integrations.md](./docs/integrations.md) | Integration catalog, credentials, OAuth |
| [pc-control.md](./docs/pc-control.md) | Computer use: the `pc_control` permission and its tools |
| [memory.md](./docs/memory.md) | Context assembly, summaries, long-term facts, chat sessions |
| [lumin.md](./docs/lumin.md) | The second brain: extractor, items, habits, reminders, insights |
| [routing.md](./docs/routing.md) | Where a captured thing belongs: memory vs knowledge base vs items |
| [terminal.md](./docs/terminal.md) | PTY sessions and the Telegram relay |
| [webhooks.md](./docs/webhooks.md) | Telegram tunnel/webhook/polling, OAuth loopback, health |
| [data-model.md](./docs/data-model.md) | SQLite schema, migrations, record types, IDs |

Repo-root maps: [ORCHESTRATION.md](./ORCHESTRATION.md) is the pipeline map and
[DEVLOG.md](./DEVLOG.md) records what changed each session.

> **Privacy note:** on a cloud provider, whatever a tool exposes leaves the machine. `pc_control`
> screen captures are sent to the configured model, and vision requires a vision-capable model. Use
> a local Ollama model if that matters.

## Project layout

```
src/                  React frontend — runtime.ts is the only bridge to the backend
  components/chat/      conversation, composer, cards, activity panel
  components/summon/    chat shell: topbar, agent list, spotlight, panels
  components/views/     workspace views (Home, Agents, Canvas, Memory, Items, Workshop, …)
  components/ui/        shared primitives (Sheet, Bubble, Chip, ListRow, Toaster, …)
  hooks/                one Zustand store per domain
src-tauri/src/        Rust backend — SQLite, providers, tools, workflows, memory, Telegram
  main.rs               module wiring, background tasks, every #[tauri::command]
  chat.rs / agents.rs   streaming chat and one-shot execution, shared tool loop
  provider.rs / http.rs multi-provider dispatch and the shared HTTP layer
  tools/                AgentTool implementations (filesystem, desktop, browser, MCP, web, …)
docs/                 design and internals
```

Frontend: React 19 + TypeScript + Tailwind v4 + Zustand. Backend: Rust / Tauri v2, SQLite via
`rusqlite`.

## Status

Early 0.x. Expect breaking changes; the [dev log](./DEVLOG.md) tracks what landed and what is
still open.
