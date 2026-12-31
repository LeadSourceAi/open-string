"use client";

import { useEffect, useRef, useState } from "react";
import { ChordDiagram } from "@/components/chord-diagram";
import { hearVoicing } from "@/components/chord-sheet";
import { useModal } from "@/components/use-modal";
import { useStudio } from "@/components/studio-context";
import {
  answerQuestion,
  HELPER_SUGGESTIONS,
  type HelperAction,
  type HelperAnswer,
  type HelperDiagram,
} from "@/lib/helper";
import { parseHelperHistory } from "@/lib/helper-history";
import { MAX_HELPER_MESSAGES, MAX_HELPER_TEXT } from "@/lib/limits";
import { resolveTuning, type Tuning } from "@/lib/music/tunings";
import type { Voicing } from "@/lib/music/voicing";

const HISTORY_KEY = "open-string:helper";

type ChatMessage = {
  id: string;
  role: "user" | "helper";
  text: string;
  answer?: HelperAnswer;
};

function loadHistory(): ChatMessage[] {
  if (typeof window === "undefined") return [];
  return parseHelperHistory(localStorage.getItem(HISTORY_KEY));
}

export function HelperChat({ onClose }: { onClose: () => void }) {
  const { studio, update } = useStudio();
  const [messages, setMessages] = useState<ChatMessage[]>(loadHistory);
  const [draft, setDraft] = useState("");
  const scroller = useRef<HTMLDivElement>(null);
  const dialog = useModal(onClose);
  const tuning = resolveTuning(studio.tuningId, studio.customTunings);

  useEffect(() => {
    localStorage.setItem(
      HISTORY_KEY,
      JSON.stringify(
        messages.slice(-MAX_HELPER_MESSAGES).map((message) => ({
          id: message.id,
          role: message.role,
          text: message.text.slice(0, MAX_HELPER_TEXT),
        })),
      ),
    );
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  function ask(text: string) {
    const trimmed = text.trim().slice(0, MAX_HELPER_TEXT);
    if (!trimmed) return;
    const answer = answerQuestion(trimmed, {
      tuning,
      style: studio.capoStyle,
      sevenths: studio.sevenths,
    });
    setMessages((current) => [
      ...current,
      { id: uid(), role: "user", text: trimmed },
      { id: uid(), role: "helper", text: answer.body, answer },
    ]);
    setDraft("");
  }

  function clear() {
    setMessages([]);
    localStorage.removeItem(HISTORY_KEY);
  }

  function run(action: HelperAction) {
    if (action.kind === "wheel") {
      update({ tab: "wheel", songPc: action.songPc, mode: action.mode, shapeId: action.shapeId });
      onClose();
      return;
    }
    if (action.kind === "tuner") {
      update({ tab: "tuner", tuningId: action.tuningId, lockedString: null });
      onClose();
      return;
    }
    localStorage.setItem(
      "open-string:helper-song",
      JSON.stringify({
        title: action.title,
        sheet: action.sheet,
        keyPc: action.keyPc,
        mode: action.mode,
        capo: action.capo,
        shapeId: action.shapeId,
      }),
    );
    window.dispatchEvent(new Event("open-string-helper-song"));
    update({ tab: "songs", songPc: action.keyPc, mode: action.mode });
    onClose();
  }

  const follow = messages.at(-1)?.answer?.suggestions ?? [];
  const suggestions = [...follow, ...HELPER_SUGGESTIONS.filter((item) => !follow.includes(item))].slice(0, 6);

  return (
    <div className="scrim fixed inset-0 z-50 flex items-end justify-center" onClick={onClose}>
      <div
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="helper-title"
        className="sheet-in flex h-[min(92dvh,760px)] w-full max-w-lg flex-col overflow-hidden rounded-t-[28px] bg-bg shadow-[var(--elev)]"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 pt-3 pb-2">
          <div>
            <p className="eyebrow">On this phone</p>
            <h2 id="helper-title" className="font-display text-3xl leading-none">
              Ask
            </h2>
          </div>
          <div className="flex items-center gap-1">
            <button type="button" onClick={clear} className="min-h-11 rounded-full px-3 text-xs font-semibold text-muted">
              Clear
            </button>
            <button type="button" onClick={onClose} aria-label="Close Ask" className="glass flex min-h-11 min-w-11 items-center justify-center rounded-full">
              ×
            </button>
          </div>
        </div>
        <div ref={scroller} className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 pb-3">
          {messages.length === 0 ? (
            <p className="text-sm leading-6 text-muted">
              Capo math, easier shapes, keys, and tunings. Nothing leaves this phone.
            </p>
          ) : null}
          {messages.map((message) =>
            message.role === "user" ? (
              <p key={message.id} className="ml-auto max-w-[85%] rounded-2xl bg-ink px-3 py-2 text-sm leading-6 text-bg">
                {message.text}
              </p>
            ) : (
              <HelperBubble key={message.id} answer={message.answer} text={message.text} onAction={run} tuning={tuning} />
            ),
          )}
        </div>
        <div className="border-t border-ink/10 px-4 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div className="no-scrollbar flex gap-2 overflow-x-auto pb-2">
            {suggestions.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                onClick={() => ask(suggestion)}
                className="min-h-11 shrink-0 rounded-full border border-ink/10 px-3 text-xs font-semibold"
              >
                {suggestion}
              </button>
            ))}
          </div>
          <form
            className="flex gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              ask(draft);
            }}
          >
            <input
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Ask about a capo, key, or chord"
              aria-label="Ask"
              className="min-h-12 min-w-0 flex-1 rounded-2xl bg-raised px-3 text-base"
            />
            <button type="submit" className="min-h-12 rounded-2xl bg-amber px-4 text-sm font-semibold text-onfill">
              Send
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

function HelperBubble({
  answer,
  text,
  onAction,
  tuning,
}: {
  answer?: HelperAnswer;
  text: string;
  onAction: (action: HelperAction) => void;
  tuning: Tuning;
}) {
  return (
    <div className="glass mr-auto max-w-[96%] rounded-2xl px-3 py-3">
      {answer?.title ? <p className="font-display text-2xl leading-none">{answer.title}</p> : null}
      <p className="mt-2 text-sm leading-6">{answer?.body ?? text}</p>
      {answer?.lines.filter((line) => line !== answer.title).map((line) => (
        <p key={line} className="mt-2 text-sm leading-5 text-amber">
          {line}
        </p>
      ))}
      {answer && answer.diagrams.some((diagram) => diagram.frets.length === 6) ? (
        <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto">
          {answer.diagrams
            .filter((diagram) => diagram.frets.length === 6)
            .map((diagram) => (
              <DiagramCard key={`${diagram.symbol}-${diagram.frets.join(".")}-${diagram.capo}`} diagram={diagram} tuning={tuning} />
            ))}
        </div>
      ) : null}
      {answer && answer.actions.length > 0 ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {answer.actions.map((action) => (
            <button
              key={action.kind + action.label}
              type="button"
              onClick={() => onAction(action)}
              className="min-h-11 rounded-full bg-ink px-3 text-xs font-semibold text-bg"
            >
              {action.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function DiagramCard({ diagram, tuning }: { diagram: HelperDiagram; tuning: Tuning }) {
  const voicing: Voicing = {
    id: `helper-${diagram.symbol}-${diagram.frets.join(".")}`,
    symbol: diagram.symbol,
    frets: diagram.frets,
    fingers: diagram.fingers,
    barre: diagram.barre,
    vibes: [],
    hint: diagram.hint,
  };
  return (
    <article className="w-36 shrink-0 rounded-2xl bg-ink/5 p-2">
      <p className="px-1 text-sm font-semibold">{diagram.symbol}</p>
      {diagram.sounding !== diagram.symbol ? <p className="px-1 text-[11px] text-muted">sounds {diagram.sounding}</p> : null}
      <ChordDiagram voicing={voicing} openMidi={tuning.midi} capo={diagram.capo} flats={tuning.flats} rootPc={0} caption="" />
      <button
        type="button"
        onClick={() => hearVoicing(voicing, tuning, diagram.capo)}
        className="mt-1 min-h-11 w-full rounded-xl bg-amber/15 text-xs font-semibold text-amber"
      >
        Hear it
      </button>
    </article>
  );
}

function uid(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}
