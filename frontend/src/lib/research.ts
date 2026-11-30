export interface ResearchResponse {
  query: string;
  reports: string[];
  summaries: string[];
  iterations: number;
}

export interface Source {
  url: string;
  domain: string;
  path: string;
  snippet: string;
}

export interface HistoryItem {
  id: string;
  query: string;
  depth: number;
  createdAt: number;
  durationMs: number;
  results: ResearchResponse;
}

export const now = () => Date.now();

export function plural(n: number, word: string) {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

function unescapePy(s: string) {
  return s
    .replace(/\\n/g, " ")
    .replace(/\\'/g, "'")
    .replace(/\\"/g, '"')
    .replace(/\\\\/g, "\\")
    .replace(/\s+/g, " ")
    .trim();
}

function toSource(url: string, snippet: string): Source | null {
  try {
    const u = new URL(url);
    return {
      url,
      domain: u.hostname.replace(/^www\./, ""),
      path: (u.pathname + u.search).replace(/\/$/, ""),
      snippet: unescapePy(snippet),
    };
  } catch {
    return null;
  }
}

// Each report looks like: "Query: [<sub-query>]\nResults: [{'url': '...', 'content': '...'}, ...]"
export function parseReport(report: string): { subQuery: string; sources: Source[] } {
  const subQuery = report.match(/^Query: \[([\s\S]*?)\]\s*\nResults:/)?.[1] ?? "";
  const sources: Source[] = [];
  const seen = new Set<string>();

  const entry =
    /\{'url':\s*(?:'([^']*)'|"([^"]*)"),\s*'content':\s*(?:'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)")\}/g;
  for (const m of report.matchAll(entry)) {
    const url = m[1] ?? m[2];
    if (seen.has(url)) continue;
    const src = toSource(url, m[3] ?? m[4] ?? "");
    if (src) {
      seen.add(url);
      sources.push(src);
    }
  }

  if (sources.length === 0) {
    for (const m of report.matchAll(/'url':\s*['"]([^'"]+)['"]/g)) {
      if (seen.has(m[1])) continue;
      const src = toSource(m[1], "");
      if (src) {
        seen.add(m[1]);
        sources.push(src);
      }
    }
  }
  return { subQuery, sources };
}

export interface PooledSource extends Source {
  passes: number[];
}

export function pooledSources(results: ResearchResponse): PooledSource[] {
  const map = new Map<string, PooledSource>();
  results.reports.forEach((r, i) => {
    for (const s of parseReport(r).sources) {
      const existing = map.get(s.url);
      if (existing) existing.passes.push(i + 1);
      else map.set(s.url, { ...s, passes: [i + 1] });
    }
  });
  return [...map.values()];
}

export function timeAgo(ts: number) {
  const s = Math.floor((Date.now() - ts) / 1000);
  if (s < 45) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} hr ago`;
  const d = Math.round(h / 24);
  if (d < 7) return `${d} day${d === 1 ? "" : "s"} ago`;
  return new Date(ts).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function formatDuration(ms: number) {
  const s = Math.max(1, Math.round(ms / 1000));
  return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${s % 60}s`;
}

export function groupLabel(ts: number) {
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((startOfDay(new Date()) - startOfDay(new Date(ts))) / 86400000);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days <= 7) return "Previous 7 days";
  return "Older";
}

export function toMarkdown(item: HistoryItem) {
  const lines = [`# ${item.results.query}`, ""];
  item.results.summaries.forEach((s, i) => {
    const { subQuery, sources } = parseReport(item.results.reports[i] ?? "");
    lines.push(`## ${i + 1}. ${subQuery || `Pass ${i + 1}`}`, "", s, "");
    if (sources.length) {
      lines.push("Sources:", ...sources.map((x) => `- ${x.url}`), "");
    }
  });
  return lines.join("\n");
}

/* ── Local storage: history ───────────────────────────── */

const HISTORY_KEY = "researchmind:history:v2";
const HISTORY_EVENT = "researchmind:history-change";
export const HISTORY_MAX = 30;

export function subscribeHistory(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(HISTORY_EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(HISTORY_EVENT, cb);
  };
}

export function readHistoryRaw(): string {
  try {
    return localStorage.getItem(HISTORY_KEY) ?? "[]";
  } catch {
    return "[]";
  }
}

export function parseHistory(raw: string): HistoryItem[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function writeHistory(items: HistoryItem[]) {
  try {
    if (items.length) localStorage.setItem(HISTORY_KEY, JSON.stringify(items));
    else localStorage.removeItem(HISTORY_KEY);
  } catch {
    /* storage unavailable or full */
  }
  window.dispatchEvent(new Event(HISTORY_EVENT));
}

/* ── Local storage: theme ─────────────────────────────── */

export type Theme = "system" | "light" | "dark";
const THEME_KEY = "researchmind:theme";
const THEME_EVENT = "researchmind:theme-change";

export function subscribeTheme(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(THEME_EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(THEME_EVENT, cb);
  };
}

export function readTheme(): Theme {
  try {
    const t = localStorage.getItem(THEME_KEY);
    return t === "light" || t === "dark" ? t : "system";
  } catch {
    return "system";
  }
}

export function writeTheme(theme: Theme) {
  try {
    if (theme === "system") localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, theme);
  } catch {
    /* ignore */
  }
  if (theme === "system") delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = theme;
  window.dispatchEvent(new Event(THEME_EVENT));
}
