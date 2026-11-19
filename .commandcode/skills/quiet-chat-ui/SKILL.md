---
name: quiet-chat-ui
description: Build or restyle a UI in the "quiet chat" design philosophy — a calm, iPhone-style conversation-first interface where the app at rest is one thread and a composer and every other feature is summoned as a card, popover, sheet or pane. Use when the user asks for a calm/minimal chat UI, an iOS/iPhone-style messaging look, a conversation-first layout, soft springy motion, translucent materials, or when working on the lup/local-agent-os chat surface. Supersedes instrument-panel-ui.
argument-hint: "[screen or component to design]"
---

# Quiet Chat UI

A conversation-first design philosophy. At rest the app shows **one thread and one
composer** — nothing else. Every other capability is *summoned*: it arrives as a card in
the thread, a popover, a sheet, or (rarely) a pane beside the chat, always growing from
the thing that opened it.

Read this before writing UI. Everything below is a constraint, not a suggestion.

This skill **supersedes `instrument-panel-ui`**. Both share the two-plane token base, the
one-accent rule and a single grammar per pattern; where they differ, this file wins.

## The thesis

**Chat is the app.** Depth comes from translucent *materials* and blur, not from hard
borders. The thread is roomy and mostly achromatic; chrome is compact. Exactly one calm
accent is reserved for send, selection, focus and live states. Motion is soft, spring-like
and always interruptible, and every surface appears from the thing that summoned it.
`prefers-reduced-motion` and `prefers-reduced-transparency` are first-class.

## Non-negotiable rules

1. **Chat is the app.** Cold start shows only: the topbar (three controls + window
   controls), the conversation or its empty state, and the composer. No persistent rail,
   no sidebar, no nav strip. If it isn't the thread or the composer, it is summoned.
2. **Summon, don't navigate.** Every feature arrives as a **card** (in the thread), a
   **popover** (anchored), a **sheet** (right floating panel or bottom sheet), or a
   **pane** (beside the chat, explicit "open alongside" only). One sheet at a time;
   opening another swaps content inside it.
3. **Origin-based transitions.** Nothing appears or disappears without an origin: a sheet
   grows from its trigger's rect, a popover from its anchor, a message from the composer.
   Every transition is interruptible.
4. **Materials over borders.** Floating surfaces are translucent + `backdrop-filter`
   blurred; the content plane is solid. Borders are hairlines, near-invisible. **Never
   more than 3 simultaneous `backdrop-filter` layers.**
5. **Roomy thread, dense chrome.** Thread: `line-height` ≥ 1.6, generous block spacing,
   comfortable measure. Composer and chrome: compact, small radii, tight gaps.
6. **Bubbles.** User turns are a single filled bubble, right-aligned. Assistant turns are
   quiet — the content plane, left-aligned, free-flowing text (not boxed). Consecutive
   turns from one side are grouped under one avatar/spacing block.
7. **One calm accent.** `--color-chat-accent` for **send, active selection, the focus ring
   and live/running states only**. Lime `--color-accent` is reserved for brand moments
   (boot collision, one signature flourish). `--color-danger` is destructive only.
   Selection is otherwise carried by brightness + surface fill, never by hue.
8. **Soft, springy motion.** Springs for scale/position (direct manipulation), tweens for
   opacity. Short. One authored easing, `EASE`. Nothing over 250ms except brand moments.
9. **Content fades at the edges.** A progressive blur + gradient mask under the topbar and
   above the composer; content scrolls beneath them, never clipped by a hard line.
10. **Typographic grammar.** Sans (`--font-sans`) for all content and the thread. Mono
    (`--font-mono`) only for metadata, counts, and time. Never mono prose.
11. **State is never lost.** Views stay mounted; streams keep running behind a sheet;
    drafts are kept. Opening a sheet or pane never interrupts a stream.
12. **Accessibility is not optional.** Keyboard-only reach for every destination, 44px hit
    targets, labelled icon buttons, `aria-live="polite"` for streaming, visible focus ring.

## Token facts

Tokens live in `src/index.css` (`@theme`) and are consumed by components — **never raw
hex in a component.** The base two-plane system is unchanged:

- Planes: `--color-background` (content, darker), `--color-surface` (chrome, lighter).
- `--color-border` hairline, `--color-muted` secondary text, `--color-foreground` primary.
- `--color-accent` = brand lime `#d7ff38` (brand moments + focus ring). `--color-chat-accent`
  = the calm chat accent. `--color-danger` = destructive only.
- `--color-primary` is deliberately neutral (`= foreground`). Never point it at an accent.

New quiet-chat tokens (see `src/index.css`): `--chat-max` (thread measure), a space scale,
material/blur tokens, bubble radii, `--shadow-soft`, and motion durations + easings. All
motion values are mirrored in `src/motion.ts` — components import presets from there, not
literals.

## The two shells

**Popover grammar** — menus, dropdowns, context menus, tooltips, small floating panels:
```
portalled to <body> · viewport-clamped · rounded-2xl · border hairline ·
material surface (translucent + blur) · shadow-soft · fade+scale in ·
dismiss on outside mousedown + Escape · opens upward when low on screen
```
Restyle of the existing `popover-shell` utility; `src/components/ui/popover.ts`
(`useAnchoredPosition`, `useDismiss`, `OPTION_ROW`) is the shared implementation — reuse it.

**Sheet grammar** — every full overlay and side panel, no exceptions:
```
scrim:    fixed inset-0, dimmed + blurred backdrop, fade in
panel:    right floating panel OR bottom sheet with detents; material surface;
          rounded-2xl; hairline border; shadow-soft
header:   LargeTitleHeader — large title that shrinks as the content scrolls under it,
          with a back chevron for pushed content and a close button
motion:   grows from the trigger rect (layoutId shared element); reverses on close;
          Esc, scrim click and close button dismiss; focus is trapped and returned
```
Restyle of `side-panel` / `overlay-panel`. Under ~1100px width a sheet overlays the chat
with a scrim; wider, the chat compresses beside it.

## Primitives

Build these in `src/components/ui/` (each with dark/light, reduced-motion, focus ring):
`Bubble`, `MessageCard`, `Chip`, `Pill`, `IconButton`, `Button`, `Scrim`, `Popover`,
`Sheet`, `Segmented`, `ListRow`, `LargeTitleHeader`, `ProgressiveEdge`, `Toast`,
`ConfirmDialog`. A dev-only `__kit` page renders all of them in every theme.

Add a sheet, a card, a command or a view as follows: *sheet* → content inside the shared
`Sheet`; *card* → a `MessageCard` variant registered in the card registry; *command* → one
entry in `src/commands.ts` (shared by `/`, `+` and ⌘K).

## Motion catalogue

All values live in `src/motion.ts`; the table is the contract.

| Surface | Animation | Value |
|---|---|---|
| Message entrance | opacity + y `12 → 0` | `0.2s` `EASE`; user from composer, assistant fade-up; 40ms stagger |
| Streaming height | spring | `stiffness 420 / damping 34`; last line fades |
| Bubble press | `whileTap` scale | `spring stiffness 500 / damping 20` |
| Popover | opacity + scale `0.97 → 1` | `0.14s` `EASE` |
| Sheet open | grow from trigger (`layoutId`) | `spring stiffness 420 / damping 30` |
| Sheet push (back) | slide + fade | `0.22s` `EASE` |
| Scrim | opacity in/out | `0.18s` `EASE` |
| Toast | opacity + y `±12` | `0.25s` easeOut |
| Composer morph (mic↔send↔stop) | scale + crossfade | `0.16s` `EASE` |
| Scroll-to-bottom pill | scale + fade in | `spring stiffness 420 / damping 30` |

`EASE = [0.2, 0, 0, 1]`. Springs for scale/position; tweens for opacity. Do not add a
second easing.

## Definition of Done

Reject the work if any of these hold:

- [ ] Anything other than the topbar, thread and composer is visible at cold start.
- [ ] A feature that navigates instead of being summoned (card / popover / sheet / pane).
- [ ] A surface that appears or disappears without an origin-based transition, or a
      transition that isn't interruptible.
- [ ] More than one accent in play, or the accent used for anything but send / selection /
      focus / live (lime for brand moments is the only exception).
- [ ] Selection conveyed by hue instead of brightness + surface fill.
- [ ] More than 3 simultaneous `backdrop-filter` layers, or blur that ignores
      `prefers-reduced-transparency`.
- [ ] Motion slower than 250ms outside a brand moment; a second easing; a hard-coded
      duration/`cubic-bezier(` in a component instead of `src/motion.ts`.
- [ ] Mono prose, or sans chrome/metadata.
- [ ] A hard scroll edge under the topbar or composer instead of a progressive fade.
- [ ] State lost when a sheet or pane opens (a stream stops, a draft is dropped).
- [ ] A destination unreachable by keyboard.
