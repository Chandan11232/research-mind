"use client";

import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { formatDuration } from "@/lib/research";

interface Props {
  query: string;
  depth: number;
  passesDone: number;
  compiling: boolean;
  steps: string[];
  startedAt: number;
}

export default function Progress({ query, depth, passesDone, compiling, steps, startedAt }: Props) {
  const [now, setNow] = useState(startedAt);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, []);

  const rows = [
    { key: "plan", label: "Understanding your question", state: "done" as const, detail: "" },
    ...Array.from({ length: depth }, (_, i) => ({
      key: `pass-${i}`,
      label: `Search pass ${i + 1} of ${depth}`,
      state: (i < passesDone ? "done" : i === passesDone && !compiling ? "active" : "pending") as
        | "done"
        | "active"
        | "pending",
      detail: steps[i] ?? "",
    })),
    {
      key: "compile",
      label: "Compiling report and sources",
      state: (compiling ? "active" : "pending") as "active" | "pending",
      detail: "",
    },
  ];

  return (
    <section className="progress-view" role="status" aria-live="polite">
      <p className="eyebrow">Researching</p>
      <h1 className="view-title">{query}</h1>
      <p className="view-meta">{formatDuration(Math.max(0, now - startedAt))} elapsed</p>

      <ol className="timeline">
        {rows.map((r) => (
          <li key={r.key} className={`tl-${r.state}`}>
            <span className="tl-marker" aria-hidden="true">
              {r.state === "done" ? (
                <Check size={12} strokeWidth={3} />
              ) : r.state === "active" ? (
                <span className="spinner" />
              ) : null}
            </span>
            <div>
              <div className="tl-label">{r.label}</div>
              {r.detail && <div className="tl-detail">{r.detail}</div>}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
