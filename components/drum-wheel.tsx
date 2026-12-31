"use client";

import { useEffect, useRef } from "react";
import { tapHaptic } from "@/lib/native";

const ITEM = 44;

type Item = { id: string; label: string };

type Props = {
  label: string;
  items: Item[];
  value: string;
  onChange: (id: string) => void;
  compact?: boolean;
};

export function DrumWheel({ label, items, value, onChange, compact = false }: Props) {
  const view = compact ? 132 : 176;
  const scroller = useRef<HTMLDivElement>(null);
  const fromCode = useRef(false);
  const timer = useRef<number>(0);

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const index = Math.max(0, items.findIndex((item) => item.id === value));
    const top = index * ITEM;
    if (Math.abs(el.scrollTop - top) < 2) return;
    fromCode.current = true;
    el.scrollTo({ top, behavior: "auto" });
    const timeout = window.setTimeout(() => {
      fromCode.current = false;
    }, 80);
    return () => window.clearTimeout(timeout);
  }, [items, value]);

  function commitFromScroll() {
    const el = scroller.current;
    if (!el || fromCode.current) return;
    const index = Math.max(0, Math.min(items.length - 1, Math.round(el.scrollTop / ITEM)));
    const id = items[index]?.id;
    if (id && id !== value) {
      void tapHaptic();
      onChange(id);
    }
  }

  return (
    <div className="glass relative min-w-0 flex-1 overflow-hidden rounded-3xl">
      <p className="px-3 pt-3 text-center text-[10px] font-semibold tracking-[0.18em] text-amber uppercase">
        {label}
      </p>
      <div className="pointer-events-none absolute inset-x-3 top-[calc(50%+8px)] h-11 -translate-y-1/2 rounded-xl border border-amber/50 bg-amber/10" />
      <div
        ref={scroller}
        className={`wheel-mask no-scrollbar overflow-y-auto overscroll-contain ${compact ? "h-[132px]" : "h-[176px]"}`}
        style={{ scrollSnapType: "y mandatory" }}
        role="listbox"
        aria-label={label}
        tabIndex={0}
        onScroll={() => {
          window.clearTimeout(timer.current);
          timer.current = window.setTimeout(commitFromScroll, 70);
        }}
        onKeyDown={(event) => {
          const index = items.findIndex((item) => item.id === value);
          if (event.key === "ArrowDown") {
            event.preventDefault();
            const next = items[Math.min(items.length - 1, index + 1)];
            if (next) onChange(next.id);
          }
          if (event.key === "ArrowUp") {
            event.preventDefault();
            const next = items[Math.max(0, index - 1)];
            if (next) onChange(next.id);
          }
        }}
      >
        <div style={{ height: (view - ITEM) / 2 }} />
        {items.map((item) => {
          const selected = item.id === value;
          return (
            <button
              key={item.id}
              type="button"
              role="option"
              aria-selected={selected}
              style={{ height: ITEM, scrollSnapAlign: "center" }}
              className={`flex w-full items-center justify-center px-2 text-center transition-colors ${
                selected ? "text-[17px] font-semibold text-ink" : "text-sm text-muted"
              }`}
              onClick={() => {
                void tapHaptic();
                onChange(item.id);
                const el = scroller.current;
                const index = items.findIndex((entry) => entry.id === item.id);
                const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
                el?.scrollTo({ top: index * ITEM, behavior: reduce ? "auto" : "smooth" });
              }}
            >
              {item.label}
            </button>
          );
        })}
        <div style={{ height: (view - ITEM) / 2 }} />
      </div>
    </div>
  );
}
