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

- Use three.js (lazy-load it, only when the den is first visible). Full reference implementation: the Appendix below (`gremlin.js`). Copy it, adapt imports to the project, do not rewrite from scratch.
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


---

## Appendix: gremlin.js

```js
// Gremlin Den - framework-agnostic. Usage:
//   import * as THREE from "three";
//   const den = createDen(THREE, canvasEl);  den.spawn(); den.setEnergy(1.5); den.dispose();
export function createDen(THREE, cv) {
  const sc = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
  cam.position.set(0, 2.6, 9); cam.lookAt(0, 0.9, 0);
  const rd = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true });
  rd.setPixelRatio(Math.min(devicePixelRatio, 2));
  sc.add(new THREE.HemisphereLight(0xffffff, 0x8888cc, 1.1));
  const dl = new THREE.DirectionalLight(0xffffff, 0.8); dl.position.set(3, 6, 5); sc.add(dl);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(4.5, 48),
    new THREE.MeshBasicMaterial({ color: 0x8b7cf6, transparent: true, opacity: 0.18 }));
  floor.rotation.x = -Math.PI / 2; sc.add(floor);

  const G = [], px = { x: 0, y: 0 }; let energy = 1, running = true, raf = 0;
  const MAX = 12;

  const size = () => { const r = cv.getBoundingClientRect(); if (!r.width) return;
    rd.setSize(r.width, r.height, false); cam.aspect = r.width / r.height; cam.updateProjectionMatrix(); };
  const ro = new ResizeObserver(size); ro.observe(cv);

  const onMove = e => { const r = cv.getBoundingClientRect();
    px.x = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width - 0.5) * 2));
    px.y = Math.max(-1, Math.min(1, -((e.clientY - r.top) / r.height - 0.5) * 2)); };
  addEventListener("pointermove", onMove);

  function spawn() {
    if (G.length >= MAX) return null;
    const m = new THREE.MeshStandardMaterial({ color: new THREE.Color().setHSL(Math.random(), 0.6, 0.62), roughness: 0.5 });
    const white = new THREE.MeshStandardMaterial({ color: 0xffffff });
    const blk = new THREE.MeshStandardMaterial({ color: 0x111111 });
    const g = new THREE.Group(), b = new THREE.Group(); g.add(b);
    const mk = (geo, mat, x, y, z) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); b.add(o); return o; };
    const body = mk(new THREE.SphereGeometry(0.6, 24, 16), m, 0, 0.7, 0); body.scale.set(1, 1.1, 0.9);
    const pup = [];
    [-1, 1].forEach(s => {
      const ear = mk(new THREE.ConeGeometry(0.22, 0.8, 12), m, s * 0.5, 1.5, 0); ear.rotation.z = -s * 0.7;
      mk(new THREE.SphereGeometry(0.17, 16, 12), white, s * 0.22, 0.95, 0.46);
      pup.push(mk(new THREE.SphereGeometry(0.08, 12, 8), blk, s * 0.22, 0.95, 0.6));
      mk(new THREE.SphereGeometry(0.16, 12, 8), m, s * 0.28, 0.1, 0.2);
    });
    const mouth = mk(new THREE.SphereGeometry(0.12, 12, 8), blk, 0, 0.55, 0.52); mouth.scale.set(1.6, 0.6, 0.4);
    g.position.set((Math.random() - 0.5) * 5, 0, (Math.random() - 0.4) * 2.5);
    g.userData = { b, pup, ph: Math.random() * 6, sp: 2 + Math.random() * 2, y: 0, v: 0, spin: 0, m };
    sc.add(g); G.push(g); return g;
  }

  const ray = new THREE.Raycaster();
  cv.addEventListener("pointerdown", e => {
    const r = cv.getBoundingClientRect();
    ray.setFromCamera({ x: ((e.clientX - r.left) / r.width) * 2 - 1, y: -((e.clientY - r.top) / r.height) * 2 + 1 }, cam);
    const h = ray.intersectObjects(G, true)[0]; if (!h) return;
    let o = h.object; while (o.parent !== sc) o = o.parent;
    const u = o.userData; u.v = 7; u.spin = 1; u.m.color.setHSL(Math.random(), 0.6, 0.62);   // jump + spin + recolour
  });

  const clk = new THREE.Clock();
  (function loop() {
    raf = requestAnimationFrame(loop);
    if (!running) { clk.getDelta(); return; }
    const dt = Math.min(clk.getDelta(), 0.05), t = clk.elapsedTime, k = energy;
    G.forEach(g => { const u = g.userData;
      u.v -= 20 * dt; u.y = Math.max(0, u.y + u.v * dt); if (u.y === 0 && u.v < 0) u.v = 0;
      g.position.y = u.y + Math.abs(Math.sin(t * u.sp * k + u.ph)) * 0.18 * k;
      u.b.scale.y = 1 + Math.sin(t * u.sp * k + u.ph) * 0.06;
      g.position.x = Math.max(-3.5, Math.min(3.5, g.position.x + Math.sin(t * 0.4 + u.ph) * 0.004 * k));
      u.spin = Math.max(0, u.spin - dt * 1.2);
      g.rotation.y += (u.spin ? 0 : (px.x * 0.7 - g.rotation.y % (Math.PI * 2)) * 0.05) + u.spin * dt * 12;
      u.pup.forEach(p => { p.position.x += ((p.position.x > 0 ? 0.22 : -0.22) + px.x * 0.05 - p.position.x) * 0.2;
                           p.position.y += (0.95 + px.y * 0.05 - p.position.y) * 0.2; });
    });
    rd.render(sc, cam);
  })();

  const free = g => g.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); });
  return {
    spawn,
    clear() { G.splice(0).forEach(g => { sc.remove(g); free(g); }); },
    count: () => G.length,
    setEnergy: v => { energy = v; },
    pause: () => { running = false; }, resume: () => { running = true; },   // call when pane hidden/shown
    dispose() { cancelAnimationFrame(raf); ro.disconnect(); removeEventListener("pointermove", onMove);
                G.forEach(free); rd.dispose(); },
  };
}
```
