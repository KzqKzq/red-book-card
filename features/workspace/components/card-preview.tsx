"use client";

import type { CSSProperties } from "react";

import type { CardBlock, CardDraft, DeckDraft } from "@/lib/schemas/deck";
import { cn } from "@/lib/utils";

const renderBlock = (block: CardBlock, compact: boolean) => {
  const blockTitle = block.title ? (
    <p
      className={cn(
        "mb-2 uppercase tracking-[0.22em] text-[color:var(--card-accent)]/76",
        compact ? "text-[10px]" : "text-[11px]"
      )}
    >
      {block.title}
    </p>
  ) : null;

  switch (block.kind) {
    case "paragraph":
      return (
        <div>
          {blockTitle}
          <p
            className={cn(
              "text-[color:var(--card-ink)]/82",
              compact ? "text-[13px] leading-6" : "text-[17px] leading-8"
            )}
          >
            {block.body}
          </p>
        </div>
      );
    case "bullets":
      return (
        <div>
          {blockTitle}
          <ul className={cn(compact ? "space-y-2.5" : "space-y-4")}>
            {block.items?.map((item) => (
              <li
                className={cn(
                  "flex items-start gap-3 text-[color:var(--card-ink)]",
                  compact ? "text-[13px] leading-5.5" : "text-[17px] leading-7"
                )}
                key={item}
              >
                <span
                  className={cn(
                    "shrink-0 rounded-full bg-[color:var(--card-accent)]",
                    compact ? "mt-2 h-1.5 w-1.5" : "mt-2.5 h-2 w-2"
                  )}
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      );
    case "steps":
      return (
        <div>
          {blockTitle}
          <ol className={cn(compact ? "space-y-3" : "space-y-4")}>
            {block.items?.map((item, index) => (
              <li className="flex gap-3" key={item}>
                <span
                  className={cn(
                    "flex shrink-0 items-center justify-center rounded-full bg-[color:var(--card-accent)] font-semibold text-white",
                    compact ? "h-6 w-6 text-[11px]" : "h-8 w-8 text-[12px]"
                  )}
                >
                  {index + 1}
                </span>
                <span
                  className={cn(
                    "text-[color:var(--card-ink)]",
                    compact ? "pt-0.5 text-[13px] leading-5.5" : "pt-0.5 text-[17px] leading-7"
                  )}
                >
                  {item}
                </span>
              </li>
            ))}
          </ol>
        </div>
      );
    case "quote":
      return (
        <div>
          {blockTitle}
          <blockquote
            className={cn(
              "border-l-2 border-[color:var(--card-accent)] text-[color:var(--card-ink)]",
              compact ? "pl-3 text-[15px] leading-7" : "pl-5 text-[24px] leading-10"
            )}
          >
            {block.quote}
          </blockquote>
        </div>
      );
    case "compare":
      return (
        <div>
          {blockTitle}
          <div className="grid grid-cols-2 gap-3">
            <div
              className={cn(
                "rounded-[24px] bg-black/5",
                compact ? "p-3" : "p-4"
              )}
            >
              <p className="text-[11px] uppercase tracking-[0.24em] text-[color:var(--card-accent)]/75">
                {block.leftLabel}
              </p>
              <p
                className={cn(
                  "mt-3 text-[color:var(--card-ink)]",
                  compact ? "text-[13px] leading-5.5" : "text-[16px] leading-7"
                )}
              >
                {block.leftValue}
              </p>
            </div>
            <div
              className={cn(
                "rounded-[24px] bg-[color:var(--card-accent)]/10",
                compact ? "p-3" : "p-4"
              )}
            >
              <p className="text-[11px] uppercase tracking-[0.24em] text-[color:var(--card-accent)]/75">
                {block.rightLabel}
              </p>
              <p
                className={cn(
                  "mt-3 text-[color:var(--card-ink)]",
                  compact ? "text-[13px] leading-5.5" : "text-[16px] leading-7"
                )}
              >
                {block.rightValue}
              </p>
            </div>
          </div>
        </div>
      );
    default:
      return null;
  }
};

type CardPreviewProps = {
  card: CardDraft;
  deck: DeckDraft;
  index: number;
  compact?: boolean;
  className?: string;
};

export function CardPreview({
  card,
  deck,
  index,
  compact = false,
  className,
}: CardPreviewProps) {
  const style = {
    "--card-bg": deck.palette.card,
    "--card-accent": deck.palette.accent,
    "--card-secondary": deck.palette.secondary,
    "--card-ink": deck.palette.ink,
  } as CSSProperties;

  return (
    <article
      className={cn(
        "relative overflow-hidden rounded-[30px] border border-black/8 bg-[color:var(--card-bg)] text-[color:var(--card-ink)] shadow-[0_18px_80px_rgba(20,10,0,0.08)]",
        compact ? "aspect-[3/4] p-5" : "aspect-[3/4] p-7 sm:p-10",
        className
      )}
      style={style}
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(255,255,255,0.85),transparent_35%),linear-gradient(150deg,transparent,rgba(182,58,43,0.06))]" />
      <div className="pointer-events-none absolute right-0 bottom-0 h-40 w-40 translate-x-8 translate-y-10 rounded-full bg-[color:var(--card-secondary)]/18 blur-3xl" />

      <div className="relative flex h-full flex-col">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-2">
            <p
              className={cn(
                "uppercase tracking-[0.3em] text-[color:var(--card-accent)]/80",
                compact ? "text-[10px]" : "text-[12px]"
              )}
            >
              {card.eyebrow ?? "AI Deck"}
            </p>
            <h3
              className={cn(
                "font-semibold tracking-tight text-balance",
                compact
                  ? "max-w-[10ch] text-[22px] leading-[1.08]"
                  : "max-w-[12ch] text-[44px] leading-[0.98]"
              )}
            >
              {card.title}
            </h3>
          </div>
          <div
            className={cn(
              "rounded-full border border-[color:var(--card-accent)]/20 uppercase tracking-[0.24em] text-[color:var(--card-accent)]/80",
              compact ? "px-3 py-1 text-[10px]" : "px-4 py-1.5 text-[11px]"
            )}
          >
            {(index + 1).toString().padStart(2, "0")}
          </div>
        </div>

        {card.summary ? (
          <p
            className={cn(
              "text-balance text-[color:var(--card-ink)]/70",
              compact
                ? "mt-4 max-w-[26ch] text-[13px] leading-5.5"
                : "mt-5 max-w-[34ch] text-[18px] leading-8"
            )}
          >
            {card.summary}
          </p>
        ) : null}

        <div className={cn("flex-1", compact ? "mt-5 space-y-4" : "mt-8 space-y-6")}>
          {card.blocks.map((block, blockIndex) => (
            <div key={`${card.id}-${block.kind}-${blockIndex}`}>
              {renderBlock(block, compact)}
            </div>
          ))}
        </div>

        <div
          className={cn(
            "mt-6 flex items-end justify-between gap-4 uppercase tracking-[0.22em] text-[color:var(--card-ink)]/45",
            compact ? "text-[10px]" : "text-[11px]"
          )}
        >
          <span>{deck.platform === "xiaohongshu" ? "Red Note" : "WeChat"}</span>
          <span>{card.accent ?? deck.style}</span>
        </div>
      </div>
    </article>
  );
}
