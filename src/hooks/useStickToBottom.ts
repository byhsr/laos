import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';

// Keeps a chat log pinned to its newest message — but only while the reader is
// already at the bottom. Scrolling up hands control back to the reader, so
// streaming text never drags them down; a "jump to latest" pill restores the pin.
//
// Two pin triggers, because one isn't enough:
//   - a message changed (or the log just mounted) → stay at the bottom
//   - the scroller gained a box → a log that mounted inside a hidden tab is 0px
//     tall, so its initial scroll went nowhere; pin it once it is shown.
export function useStickToBottom(ref: RefObject<HTMLElement | null>, signal: unknown) {
  const [atBottom, setAtBottom] = useState(true);
  // Whether the next content change should follow the bottom. Kept in a ref so
  // the scroll listener can flip it without a re-render per scroll event.
  const stick = useRef(true);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onScroll = () => {
      const near = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
      stick.current = near;
      setAtBottom(near);
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => el.removeEventListener('scroll', onScroll);
  }, [ref]);

  useLayoutEffect(() => {
    const el = ref.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [ref, signal]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // Only the scroller's own box, never its content: growing text must not drag
    // a reader who has scrolled up back down.
    const ro = new ResizeObserver(() => { if (stick.current) el.scrollTop = el.scrollHeight; });
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);

  const scrollToBottom = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    stick.current = true;
    setAtBottom(true);
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [ref]);

  return { atBottom, scrollToBottom };
}
