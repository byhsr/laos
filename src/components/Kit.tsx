import { useRef, useState, type ReactNode } from 'react';
import { MessageSquare, Search, Settings, Star } from 'lucide-react';
import { activeTheme, applyTheme, THEMES, type ThemeKey } from '../theme';
import { toast } from '../hooks/useToast';
import { Button, GHOST_BTN, IconButton } from './ui/Button';
import { Bubble } from './ui/Bubble';
import { Chip } from './ui/Chip';
import { ListRow } from './ui/ListRow';
import { MessageCard } from './ui/MessageCard';
import { Pill } from './ui/Pill';
import { Popover } from './ui/PopoverPanel';
import { ProgressiveEdge } from './ui/ProgressiveEdge';
import { Segmented } from './ui/Segmented';
import { Sheet } from './ui/Sheet';

// The dev-only primitive gallery (`?kit=1`). Every primitive in every theme with
// its animations, so motion and materials can be reviewed without the app.
function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-border bg-surface p-4">
      <h2 className="mb-3 font-mono text-[10px] tracking-wider text-muted uppercase">{title}</h2>
      <div className="relative flex flex-wrap items-center gap-3">{children}</div>
    </section>
  );
}

export function Kit() {
  const [theme, setTheme] = useState<ThemeKey>(activeTheme());
  const [seg, setSeg] = useState<'a' | 'b' | 'c'>('a');
  const [sheet, setSheet] = useState(false);
  const [pop, setPop] = useState(false);
  const anchor = useRef<HTMLDivElement>(null);

  const pick = (k: ThemeKey) => { applyTheme(k); setTheme(k); };

  return (
    <div className="min-h-screen bg-background p-6 text-foreground">
      <div className="mx-auto flex max-w-[900px] flex-col gap-4">
        <header className="flex items-center gap-2">
          <h1 className="mr-auto text-lg font-semibold">quiet-chat kit</h1>
          <Segmented value={theme} onChange={pick} options={THEMES.map((t) => ({ value: t.key, label: t.key }))} />
        </header>

        <Block title="progressive edge">
          <p className="py-6 text-[13px] text-muted">content scrolls under a soft frost</p>
          <ProgressiveEdge side="bottom" />
        </Block>

        <Block title="buttons">
          <Button variant="primary">primary</Button>
          <Button>default</Button>
          <Button variant="accent">accent</Button>
          <Button variant="danger">danger</Button>
          <IconButton label="star" className={GHOST_BTN}><Star className="h-4 w-4" /></IconButton>
        </Block>

        <Block title="chips & pills">
          <Chip icon={<Search size={12} />}>search</Chip>
          <Chip active>active</Chip>
          <Pill><Star size={12} /> model · qwen3</Pill>
        </Block>

        <Block title="segmented">
          <Segmented value={seg} onChange={setSeg} options={[{ value: 'a', label: 'one' }, { value: 'b', label: 'two' }, { value: 'c', label: 'three' }]} />
        </Block>

        <Block title="bubbles">
          <div className="flex w-full flex-col gap-1.5">
            <div className="flex justify-end"><Bubble variant="user" tail>How do I ship this?</Bubble></div>
            <Bubble variant="assistant">Push the branch, open a PR, and let CI run.</Bubble>
          </div>
        </Block>

        <Block title="message card">
          <div className="w-full max-w-[420px]">
            <MessageCard
              icon={<MessageSquare size={16} />}
              title="Task created"
              subtitle="due tomorrow"
              trailing={<span>›</span>}
              actions={<><Chip>open</Chip><Chip>dismiss</Chip></>}
            />
          </div>
        </Block>

        <Block title="list rows">
          <div className="w-full max-w-[420px]">
            <ListRow icon={<Settings size={16} />} title="Settings" subtitle="general, models, appearance" trailing={<span>›</span>} />
          </div>
        </Block>

        <Block title="popover">
          <div ref={anchor}>
            <Button onClick={() => setPop((v) => !v)}>toggle popover</Button>
          </div>
          <Popover open={pop} anchor={anchor} onClose={() => setPop(false)} matchWidth minWidth={200}>
            <div className="p-2 text-xs text-muted">anchored popover</div>
          </Popover>
        </Block>

        <Block title="sheet & toast">
          <Button onClick={() => setSheet(true)}>open sheet</Button>
          <Button onClick={() => toast('saved to memory', 'success')}>toast</Button>
        </Block>

        <Sheet open={sheet} onClose={() => setSheet(false)} title="Quiet sheet">
          <div className="flex flex-col gap-1 pt-2">
            {Array.from({ length: 14 }).map((_, i) => (
              <ListRow key={i} icon={<Settings size={16} />} title={`row ${i + 1}`} subtitle="scroll me" />
            ))}
          </div>
        </Sheet>
      </div>
    </div>
  );
}
