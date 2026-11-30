"use client";

import { useState } from "react";
import { Check, Clock, Copy, Download, ExternalLink, Layers, Link2, RotateCw } from "lucide-react";
import {
  formatDuration,
  parseReport,
  plural,
  pooledSources,
  timeAgo,
  toMarkdown,
  type HistoryItem,
} from "@/lib/research";

interface Props {
  item: HistoryItem;
  onRerun: () => void;
}

export default function Report({ item, onRerun }: Props) {
  const [copied, setCopied] = useState(false);
  const { results } = item;
  const sources = pooledSources(results);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(toMarkdown(item));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard unavailable */
    }
  };

  const download = () => {
    const blob = new Blob([toMarkdown(item)], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${results.query.slice(0, 60).replace(/[^\w]+/g, "-").replace(/^-|-$/g, "") || "research"}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <article className="report">
      <header className="report-head">
        <p className="eyebrow">Research report</p>
        <h1 className="view-title">{results.query}</h1>
        <div className="chips">
          <span className="chip">
            <Layers size={13} /> {plural(results.iterations, "pass")}
          </span>
          <span className="chip">
            <Link2 size={13} /> {plural(sources.length, "source")}
          </span>
          <span className="chip">
            <Clock size={13} /> {formatDuration(item.durationMs)} · {timeAgo(item.createdAt)}
          </span>
        </div>
        <div className="report-actions">
          <button className="btn btn-secondary" onClick={copy}>
            {copied ? <Check size={14} /> : <Copy size={14} />}
            {copied ? "Copied" : "Copy"}
          </button>
          <button className="btn btn-secondary" onClick={download}>
            <Download size={14} /> Markdown
          </button>
          <button className="btn btn-secondary" onClick={onRerun}>
            <RotateCw size={14} /> Re-run
          </button>
        </div>
      </header>

      <div className="report-grid">
        <div className="findings">
          <h2 className="section-title">Findings</h2>
          {results.summaries.map((summary, i) => {
            const { subQuery } = parseReport(results.reports[i] ?? "");
            return (
              <section key={i} className="finding">
                <span className="finding-num">{i + 1}</span>
                <div>
                  <h3 className="finding-title">{subQuery || `Pass ${i + 1}`}</h3>
                  <p className="finding-body">{summary}</p>
                </div>
              </section>
            );
          })}
          <p className="disclaimer">
            AI-generated summary. Verify important details against the sources.
          </p>
        </div>

        <aside className="source-rail" aria-label="Sources">
          <h2 className="section-title">
            Sources <span className="count">{sources.length}</span>
          </h2>
          <ul className="source-cards">
            {sources.map((s, i) => (
              <li key={s.url}>
                <a href={s.url} target="_blank" rel="noopener noreferrer" className="source-card">
                  <span className="source-top">
                    <span className="avatar" aria-hidden="true">
                      {s.domain.charAt(0).toUpperCase()}
                    </span>
                    <span className="source-domain">{s.domain}</span>
                    <span className="source-pass">
                      {s.passes.map((p) => `P${p}`).join(" ")}
                    </span>
                    <ExternalLink size={12} className="source-ext" />
                  </span>
                  {s.snippet && <span className="source-snippet">{s.snippet}</span>}
                  <span className="sr-only">Source {i + 1}</span>
                </a>
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </article>
  );
}
