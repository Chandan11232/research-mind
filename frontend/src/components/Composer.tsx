"use client";

import { ArrowUp, Square } from "lucide-react";
import { plural } from "@/lib/research";

interface Props {
  value: string;
  onChange: (v: string) => void;
  depth: number;
  onDepth: (d: number) => void;
  onSubmit: () => void;
  onStop: () => void;
  loading: boolean;
  placeholder?: string;
  autoFocus?: boolean;
  compact?: boolean;
}

const DEPTHS = [1, 2, 3, 4, 5];
const DEPTH_HINT: Record<number, string> = {
  1: "Quick",
  2: "Standard",
  3: "Thorough",
  4: "Deep",
  5: "Exhaustive",
};

export default function Composer({
  value,
  onChange,
  depth,
  onDepth,
  onSubmit,
  onStop,
  loading,
  placeholder = "Ask anything you want researched…",
  autoFocus,
  compact,
}: Props) {
  return (
    <form
      className={`composer ${compact ? "composer-compact" : ""}`}
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
    >
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        rows={compact ? 2 : 3}
        aria-label="Research question"
        autoFocus={autoFocus}
        disabled={loading}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            onSubmit();
          }
        }}
      />
      <div className="composer-bar">
        <div className="depth">
          <span id={`depth-${compact ? "c" : "h"}`}>Depth</span>
          <div
            className="segmented"
            role="radiogroup"
            aria-labelledby={`depth-${compact ? "c" : "h"}`}
          >
            {DEPTHS.map((d) => (
              <button
                key={d}
                type="button"
                role="radio"
                aria-checked={depth === d}
                disabled={loading}
                onClick={() => onDepth(d)}
                title={`${DEPTH_HINT[d]} · ${plural(d, "search pass")}`}
              >
                {d}
              </button>
            ))}
          </div>
          <span className="depth-hint">{DEPTH_HINT[depth]}</span>
        </div>

        <div className="actions">
          {loading ? (
            <button type="button" className="btn btn-secondary" onClick={onStop}>
              <Square size={12} fill="currentColor" /> Stop
            </button>
          ) : (
            <button type="submit" className="btn btn-primary" disabled={!value.trim()}>
              Research <ArrowUp size={15} />
            </button>
          )}
        </div>
      </div>
    </form>
  );
}
