"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { Monitor, Moon, Plus, Search, Sun, Trash2, X } from "lucide-react";
import {
  groupLabel,
  readTheme,
  subscribeTheme,
  writeTheme,
  type HistoryItem,
  type Theme,
} from "@/lib/research";

interface Props {
  items: HistoryItem[];
  activeId: string | null;
  online: boolean | null;
  open: boolean;
  onClose: () => void;
  onNew: () => void;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
  onClear: () => void;
}

const THEMES: { value: Theme; label: string; icon: typeof Sun }[] = [
  { value: "system", label: "System", icon: Monitor },
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
];

const GROUP_ORDER = ["Today", "Yesterday", "Previous 7 days", "Older"];

export default function Sidebar({
  items,
  activeId,
  online,
  open,
  onClose,
  onNew,
  onSelect,
  onDelete,
  onClear,
}: Props) {
  const [filter, setFilter] = useState("");
  const theme = useSyncExternalStore(subscribeTheme, readTheme, () => "system" as Theme);

  const groups = useMemo(() => {
    const f = filter.trim().toLowerCase();
    const map = new Map<string, HistoryItem[]>();
    for (const it of items) {
      if (f && !it.query.toLowerCase().includes(f)) continue;
      const g = groupLabel(it.createdAt);
      map.set(g, [...(map.get(g) ?? []), it]);
    }
    return GROUP_ORDER.filter((g) => map.has(g)).map((g) => ({ label: g, items: map.get(g)! }));
  }, [items, filter]);

  return (
    <>
      {open && <div className="scrim" onClick={onClose} aria-hidden="true" />}
      <aside className={`sidebar ${open ? "sidebar-open" : ""}`} aria-label="Sidebar">
        <div className="sidebar-top">
          <div className="brand">
            <span className="brand-mark" aria-hidden="true">
              <Search size={13} strokeWidth={2.5} />
            </span>
            ResearchMind
          </div>
          <button className="icon-btn sidebar-close" onClick={onClose} aria-label="Close sidebar">
            <X size={16} />
          </button>
        </div>

        <button className="btn btn-secondary new-btn" onClick={onNew}>
          <Plus size={15} /> New research
          <kbd>⌘K</kbd>
        </button>

        {items.length > 0 && (
          <div className="filter">
            <Search size={13} />
            <input
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Search history"
              aria-label="Search history"
            />
          </div>
        )}

        <nav className="history" aria-label="History">
          {items.length === 0 && (
            <p className="history-empty">
              Your research is saved here so you can come back to it.
            </p>
          )}
          {items.length > 0 && groups.length === 0 && (
            <p className="history-empty">No matches for “{filter}”.</p>
          )}
          {groups.map((g) => (
            <div key={g.label} className="history-group">
              <div className="history-label">{g.label}</div>
              {g.items.map((it) => (
                <div
                  key={it.id}
                  className={`history-row ${it.id === activeId ? "history-active" : ""}`}
                >
                  <button
                    className="history-item"
                    onClick={() => onSelect(it.id)}
                    title={it.query}
                    aria-current={it.id === activeId ? "page" : undefined}
                  >
                    {it.query}
                  </button>
                  <button
                    className="icon-btn history-del"
                    onClick={() => onDelete(it.id)}
                    aria-label={`Delete “${it.query}”`}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
          ))}
        </nav>

        <div className="sidebar-foot">
          <div className="foot-row">
            <span className="conn" title={online ? "Backend reachable" : "Backend unreachable"}>
              <span
                className={`dot ${online === null ? "" : online ? "dot-ok" : "dot-bad"}`}
                aria-hidden="true"
              />
              {online === null ? "Checking…" : online ? "Connected" : "Offline"}
            </span>
            {items.length > 0 && (
              <button className="btn btn-ghost" onClick={onClear}>
                Clear history
              </button>
            )}
          </div>
          <div className="segmented segmented-full" role="radiogroup" aria-label="Theme">
            {THEMES.map(({ value, label, icon: Icon }) => (
              <button
                key={value}
                role="radio"
                aria-checked={theme === value}
                onClick={() => writeTheme(value)}
                title={label}
                aria-label={label}
              >
                <Icon size={14} />
              </button>
            ))}
          </div>
        </div>
      </aside>
    </>
  );
}
