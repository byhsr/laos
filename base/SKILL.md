---
name: laos-interface
description: Redesign the Laos local agent app's interface into a living chat-first workspace - Dynamic-Island style agent bar, three panes (agents / chat / live canvas), inline live generated widgets and infographics, spaces for agent controls, and interactive 3D gremlins. Use whenever the task touches the Laos UI, chat layout, agent sidebar, top bar, agent controls (connections, memory, tools, persona), inline widgets, or gremlins, even if the user only says "update the interface" or "make it feel more alive".
---

# Laos interface

Goal: turn the current Laos UI (static dark chat app with an icon rail, a chats list, a centred greeting and a composer) into a **living chat**. Everything is interactive, the agent can draw live UI inside the conversation, and it all still feels like a smooth messaging app.

Do NOT touch the backend, agent runtime, IPC, or data model unless a step below says so. This is a front-end change. Keep every existing feature reachable.

## 0. Before writing code

1. Inspect the repo: framework, state management, styling system, how messages/agents/chats are stored, how the window chrome (sidebar toggle, minimize, maximize, close, new-chat button) is wired.
2. List the existing components that map to the new layout (see section 1). Reuse them; restyle rather than rewrite.
3. If the stack or a mapping is unclear, ask the user one short question. Do not guess.
4. Work in small steps (sections 1 to 6 in order). Run the app after each step.

## 1. Current UI to preserve

- Dark theme, monospace for labels/chips/chat list, bold sans for the greeting. Keep the existing design tokens; add new ones instead of replacing.
- Left icon rail (home, agents, memory, workflows, tasks, integrations, terminal, outreach, runs, ideas, notifications, settings).
- Chats list: avatar + agent name (faith, coldy, creato, leadhunter, pitchwriter, researcher, strategist ...). One chat per agent.
- Empty state: "Good afternoon, <agent>" + suggestion chips.
- Composer: placeholder with slash commands (/agents /tasks /switch /help), plus, options, mic.
- Window controls top right, sidebar toggle and new-chat top left.

## 2. Target layout: three panes

```
| LEFT (250px)        | CENTER (flex)                         | RIGHT (340px)   |
| Agents | Controls   |  [ island: icon + name ]              | Live canvas     |
| chat-style list     |  messages ...                         | widgets, den    |
|                     |  composer                             |                 |
```

- **Left pane** has two tabs. `Agents` = the chats list, styled like a messaging app (avatar, name, one-line subtitle, last-message preview, unread dot). `Controls` = what the icon rail holds today (agents, memory, workflows, tasks, integrations, terminal, outreach, runs, ideas, notifications, settings) as a list of sections; clicking one opens it as a **space** (section 4). The icon rail can collapse into this tab; keep a compact rail only if the user wants it.
- **Center pane** is the chat. Messages: user bubbles right, agent bubbles left, rounded 20px, spring pop-in. Agent typing indicator before replies. Empty state and suggestion chips stay.
- **Right pane** is the live canvas: pinned widgets, generated infographics, the gremlin den. Collapsible (existing top-right panel toggle controls it). User can drag the dividers to resize; persist widths.
- Narrow windows: hide left pane, right pane becomes a strip above the chat.

## 3. The island (top bar)

A black pill, centred at the top of the center pane, overlaying the chat.

- Collapsed: agent avatar/icon + agent name + chevron. ~210px wide. Shows a one-line live status when the agent is working ("looking for coffee shops in Medellin...") like the reference Dynamic Island.
- Click: it morphs wider (spring `cubic-bezier(.3,1.4,.5,1)`, ~350ms) and reveals a 2-column grid of options for **that agent**: Connections, Memory, Tools, Persona, plus any per-agent section that exists today (tasks, runs, workflows).
- Click an option: the island closes and a **space** slides up over the chat (section 4).
- Click outside or Esc closes it.
- Chat content gets top padding (~76px) so nothing sits under the island.

## 4. Spaces

A space is a full-pane view layered over the chat, entered from the island or the Controls tab.

- Slides up from the bottom (`translateY(105%)` to 0, spring easing). Header: "<Agent> / <Section>" and a `Back to chat` button. Esc also goes back.
- Contents are the real existing settings screens for that section (connections, memory, tools, persona...), restyled to the soft-card look: rows with rounded 16px cards, toggles on the right, sliders inline.
- State changes are live (no save button) and write through the existing settings/store code.

## 5. Live widgets in chat

The agent can answer with UI, not just text: charts, infographics, tables, forms, mini tools. All render inline as a message and can be pinned to the right pane.

- Add a message part type `widget` carrying an HTML string (and optional title).
- Render in a sandboxed iframe: `sandbox="allow-scripts"`, `srcdoc`, no network access, no `allow-same-origin`. Never inject agent HTML into the app DOM.
- Inject the app's colour tokens as CSS variables into the iframe so widgets match the theme (dark by default).
- Bridge with `postMessage`:
  - widget to app: `{type:"resize", height}` (auto-fit), `{type:"prompt", text}` (acts like the user typed it), `{type:"pin"}`.
  - app to widget: `{type:"theme", vars}` when the theme changes.
- Teach the agent about it: add a short paragraph to the agent system prompt: "You may reply with a widget: a single self-contained HTML snippet (inline CSS/JS, no external requests, use the CSS variables --bg --ink --ac). Use it when a visual explains better than text. Call `sendPrompt(text)` to continue the conversation from a button."
- Widgets animate in with the same pop-in as messages. Charts should animate their values (height/width transitions with spring easing).
- Setting `Live widgets` (Controls tab) turns this off; fall back to plain text.

## 6. Gremlins (3D, interactive)

Small mascots that live in the right pane ("Gremlin Den") and can also act as status indicators.

- Use three.js (lazy-load it, only when the den is first visible). Full reference implementation: `references/gremlin.js`. Copy it, adapt imports to the project, do not rewrite from scratch.
- Behaviour: idle bounce and squish, wander, eyes and body turn toward the pointer, **click = jump + spin + recolour**.
- Triggers: the agent or user says "gremlin" / "spawn"; a `+ Spawn` button; optionally one gremlin per running agent task that works while the task runs and celebrates when it finishes.
- Controls tab: `Gremlin energy` slider (animation speed multiplier), live count.
- Limits and hygiene: max 12 gremlins; pause the render loop when the pane is hidden or the window is blurred; observe canvas size with ResizeObserver; `dispose()` geometries/materials on clear and on unmount; cap pixel ratio at 2.
- Keep gremlins decorative. They must never block clicks on UI above them.

## 7. Motion and feel

- One easing everywhere for "alive" motion: `cubic-bezier(.3,1.4,.5,1)`. Plain `ease-out` for fades.
- Message pop-in: scale .8 + translateY 10px to normal, 300ms.
- Honour `prefers-reduced-motion`: drop springs and the gremlin wander, keep state changes instant.
- Keyboard: Cmd/Ctrl+K opens the island options, Esc closes island/space, existing slash commands keep working.

## 8. Done when

- [ ] Three panes render; left tab switch works; right pane collapses and resizes.
- [ ] Island shows icon + name + live status, expands, opens spaces, closes on Esc.
- [ ] Every section from the old icon rail is reachable from the island or the Controls tab.
- [ ] Switching agents swaps chat, island identity and accent colour with no flash.
- [ ] A widget reply renders in a sandboxed iframe, resizes, and `sendPrompt` works.
- [ ] Gremlins spawn, follow the pointer, react to clicks, and stop rendering when hidden.
- [ ] Old behaviour intact: slash commands, suggestion chips, mic, window controls, chat history.
- [ ] No new console errors; reduced-motion respected.

Report back to the user with: what was changed, which old components were reused, and anything from section 8 you could not finish.
