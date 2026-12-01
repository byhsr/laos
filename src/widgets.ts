// The widget part: an agent can answer with UI, not just text. A widget is a
// self-contained HTML snippet the model emits as a fenced ```widget block inside
// its reply. Splitting the reply into parts lets the thread render the prose as
// markdown and the widget in a sandboxed frame, while the stored form stays the
// raw markdown (so history round-trips and the parts re-derive on resume).

export type MessagePart =
  | { type: 'text'; text: string }
  | { type: 'widget'; html: string; title?: string };

// ```widget  — or  ```widget title="something"
const FENCE = /```widget[ \t]*([^\n]*)\n([\s\S]*?)```/g;

function titleFrom(info: string): string | undefined {
  const m = /title\s*=\s*"([^"]*)"|title\s*=\s*'([^']*)'|title\s*=\s*(\S+)/.exec(info);
  const t = m?.[1] ?? m?.[2] ?? m?.[3];
  return t ? t.trim() : undefined;
}

// Split a reply into text and widget parts. Prose between fences becomes text
// parts; each closed ```widget fence becomes a widget part. An unterminated fence
// (mid-stream) is left in the text so it renders as a code block until it closes.
export function splitParts(content: string): MessagePart[] {
  const parts: MessagePart[] = [];
  let last = 0;
  FENCE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = FENCE.exec(content)) !== null) {
    const before = content.slice(last, m.index);
    if (before.trim()) parts.push({ type: 'text', text: before.trim() });
    const html = m[2].trim();
    if (html) parts.push({ type: 'widget', html, title: titleFrom(m[1]) });
    last = m.index + m[0].length;
  }
  const tail = content.slice(last);
  if (tail.trim()) parts.push({ type: 'text', text: tail.trim() });
  return parts.length ? parts : [{ type: 'text', text: content }];
}

// True when a reply carries at least one closed widget fence.
export function hasWidget(content: string): boolean {
  FENCE.lastIndex = 0;
  return FENCE.test(content);
}
