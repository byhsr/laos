// The thread's empty state. It is intentionally blank — no scripted greeting and
// no quick-action chips. Kept as a component so both chat surfaces import it the
// same way they always have.
export function EmptyChat(_props: { suggestions?: string[]; onPick: (text: string) => void }) {
  return null;
}
