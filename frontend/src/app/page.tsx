"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { AlertCircle, ArrowRight, Menu, Search } from "lucide-react";
import Composer from "@/components/Composer";
import Progress from "@/components/Progress";
import Report from "@/components/Report";
import Sidebar from "@/components/Sidebar";
import {
  HISTORY_MAX,
  now,
  parseHistory,
  readHistoryRaw,
  subscribeHistory,
  writeHistory,
  type HistoryItem,
  type ResearchResponse,
} from "@/lib/research";

const SUGGESTIONS = [
  {
    tag: "Technology",
    title: "Top AI trends in 2026",
    desc: "What's shaping products, infrastructure and research this year.",
  },
  {
    tag: "Science",
    title: "Latest breakthroughs in quantum computing",
    desc: "Hardware milestones, error correction and real-world use cases.",
  },
  {
    tag: "Engineering",
    title: "How does retrieval-augmented generation work?",
    desc: "Architecture, components and common failure modes.",
  },
  {
    tag: "Developer tools",
    title: "Best Python frameworks for machine learning",
    desc: "How the main options compare and when to pick each.",
  },
];

interface ActiveRun {
  query: string;
  depth: number;
  passesDone: number;
  compiling: boolean;
  steps: string[];
  startedAt: number;
}

export default function Home() {
  const [query, setQuery] = useState("");
  const [depth, setDepth] = useState(2);
  const [active, setActive] = useState<ActiveRun | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [online, setOnline] = useState<boolean | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const mainRef = useRef<HTMLElement>(null);

  const API_BASE = process.env.NEXT_PUBLIC_API_BASE || "http://localhost:8000";

  const historyRaw = useSyncExternalStore(subscribeHistory, readHistoryRaw, () => "[]");
  const history = useMemo(() => parseHistory(historyRaw), [historyRaw]);
  const selected = history.find((h) => h.id === selectedId) ?? null;
  const loading = active !== null;

  /* Backend health */
  useEffect(() => {
    let cancelled = false;
    const check = async () => {
      try {
        const res = await fetch(`${API_BASE}/health`, { cache: "no-store" });
        if (!cancelled) setOnline(res.ok);
      } catch {
        if (!cancelled) setOnline(false);
      }
    };
    check();
    const t = setInterval(check, 30000);
    return () => {
      cancelled = true;
      clearInterval(t);
    };
  }, [API_BASE]);

  const scrollTop = () => mainRef.current?.scrollTo({ top: 0 });

  const newResearch = () => {
    if (loading) return;
    setSelectedId(null);
    setError(null);
    setQuery("");
    setSidebarOpen(false);
    scrollTop();
  };

  /* Cmd/Ctrl+K → new research */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        newResearch();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const stop = () => abortRef.current?.abort();

  const runResearch = async (override?: string, overrideDepth?: number) => {
    const q = (override ?? query).trim();
    const d = overrideDepth ?? depth;
    if (!q || loading) return;

    setQuery(q);
    setDepth(d);
    setError(null);
    setSelectedId(null);
    setSidebarOpen(false);
    scrollTop();

    const startedAt = now();
    setActive({ query: q, depth: d, passesDone: 0, compiling: false, steps: [], startedAt });

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const url = `${API_BASE}/research/stream?query=${encodeURIComponent(q)}&max_iterations=${d}`;
      const response = await fetch(url, { signal: controller.signal });
      if (!response.ok) throw new Error(`Server responded with ${response.status}`);

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      if (reader) {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const chunks = buffer.split("\n\n");
          buffer = chunks.pop() || "";

          for (const chunk of chunks) {
            if (!chunk.startsWith("data: ")) continue;
            const data = JSON.parse(chunk.slice(6));
            if (data.done) continue;
            const first = data.summary ? String(data.summary).split(/(?<=[.!?])\s/)[0] : "";
            setActive((prev) =>
              prev
                ? {
                    ...prev,
                    passesDone: Math.max(prev.passesDone, data.iteration),
                    steps: first ? [...prev.steps, first] : prev.steps,
                  }
                : prev
            );
          }
        }
      }

      setActive((prev) => (prev ? { ...prev, compiling: true, passesDone: d } : prev));
      const fullRes = await fetch(`${API_BASE}/research`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: q, max_iterations: d }),
        signal: controller.signal,
      });

      if (!fullRes.ok) {
        const err = await fullRes.json().catch(() => null);
        throw new Error(err?.detail || `Server responded with ${fullRes.status}`);
      }

      const results: ResearchResponse = await fullRes.json();
      const item: HistoryItem = {
        id: crypto.randomUUID(),
        query: q,
        depth: d,
        createdAt: now(),
        durationMs: now() - startedAt,
        results,
      };
      writeHistory([item, ...history].slice(0, HISTORY_MAX));
      setSelectedId(item.id);
      setQuery("");
      setOnline(true);
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === "AbortError") {
        setError("Research stopped.");
      } else if (err instanceof TypeError) {
        setOnline(false);
        setError(
          `Can't reach the research server at ${API_BASE}. Make sure the backend is running, then try again.`
        );
      } else {
        setError(err instanceof Error ? err.message : "An unexpected error occurred.");
      }
    } finally {
      setActive(null);
      abortRef.current = null;
    }
  };

  const deleteItem = (id: string) => {
    writeHistory(history.filter((h) => h.id !== id));
    if (selectedId === id) setSelectedId(null);
  };

  const clearAll = () => {
    if (!window.confirm("Delete all saved research from this browser?")) return;
    writeHistory([]);
    setSelectedId(null);
  };

  const composerProps = {
    value: query,
    onChange: setQuery,
    depth,
    onDepth: setDepth,
    onSubmit: () => runResearch(),
    onStop: stop,
    loading,
  };

  return (
    <div className="app">
      <Sidebar
        items={history}
        activeId={selectedId}
        online={online}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onNew={newResearch}
        onSelect={(id) => {
          if (loading) return;
          setSelectedId(id);
          setError(null);
          setSidebarOpen(false);
          scrollTop();
        }}
        onDelete={deleteItem}
        onClear={clearAll}
      />

      <div className="content">
        <div className="mobile-bar">
          <button className="icon-btn" onClick={() => setSidebarOpen(true)} aria-label="Open sidebar">
            <Menu size={18} />
          </button>
          <span className="brand">ResearchMind</span>
        </div>

        <main className="main" ref={mainRef}>
          {active ? (
            <div className="container container-narrow">
              <Progress
                query={active.query}
                depth={active.depth}
                passesDone={active.passesDone}
                compiling={active.compiling}
                steps={active.steps}
                startedAt={active.startedAt}
              />
              <div className="stop-row">
                <button className="btn btn-secondary" onClick={stop}>
                  Stop research
                </button>
              </div>
            </div>
          ) : selected ? (
            <div className="container">
              <Report item={selected} onRerun={() => runResearch(selected.query, selected.depth)} />
              <div className="followup">
                <p className="followup-label">Research something else</p>
                <Composer {...composerProps} compact placeholder="Ask a new question…" />
              </div>
            </div>
          ) : (
            <div className="container container-narrow">
              <section className="hero">
                <span className="hero-mark" aria-hidden="true">
                  <Search size={20} strokeWidth={2.25} />
                </span>
                <h1>What would you like to research?</h1>
                <p>
                  Ask a question and ResearchMind searches the web in several passes, then writes up
                  what it finds — with sources you can check.
                </p>
              </section>

              <Composer {...composerProps} autoFocus />

              {error && (
                <div className="error" role="alert">
                  <AlertCircle size={16} />
                  <span>{error}</span>
                </div>
              )}

              <section className="suggestions" aria-label="Suggested questions">
                <h2 className="section-title">Try one of these</h2>
                <div className="suggest-grid">
                  {SUGGESTIONS.map((s) => (
                    <button
                      key={s.title}
                      className="suggest-card"
                      onClick={() => runResearch(s.title)}
                    >
                      <span className="suggest-tag">{s.tag}</span>
                      <span className="suggest-title">{s.title}</span>
                      <span className="suggest-desc">{s.desc}</span>
                      <ArrowRight size={15} className="suggest-arrow" />
                    </button>
                  ))}
                </div>
              </section>

              <section className="how" aria-label="How it works">
                <h2 className="section-title">How it works</h2>
                <ol className="how-steps">
                  <li>
                    <span className="how-num">1</span>
                    <div>
                      <strong>Search</strong>
                      <p>Finds relevant pages on the web for your question.</p>
                    </div>
                  </li>
                  <li>
                    <span className="how-num">2</span>
                    <div>
                      <strong>Go deeper</strong>
                      <p>Each extra pass looks for details earlier ones missed.</p>
                    </div>
                  </li>
                  <li>
                    <span className="how-num">3</span>
                    <div>
                      <strong>Summarize</strong>
                      <p>Writes up findings and links every source it used.</p>
                    </div>
                  </li>
                </ol>
              </section>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
