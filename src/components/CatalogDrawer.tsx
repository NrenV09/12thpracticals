import { useMemo, useState } from 'react';
import { Check, Search, X } from 'lucide-react';
import type { PracticalDefinition, Subject } from '../types/lab';

interface CatalogDrawerProps {
  open: boolean;
  onClose: () => void;
  practicals: PracticalDefinition[];
  activeId: string;
  initialFilter: 'all' | Subject;
  completedIds: string[];
  onSelect: (p: PracticalDefinition) => void;
}

export function CatalogDrawer({
  open,
  onClose,
  practicals,
  activeId,
  initialFilter,
  completedIds,
  onSelect,
}: CatalogDrawerProps) {
  const [filter, setFilter] = useState<'all' | Subject>(initialFilter);
  const [query, setQuery] = useState('');

  // Keep filter synced whenever opened via Chemistry / Physics nav links
  const [lastInitial, setLastInitial] = useState(initialFilter);
  if (lastInitial !== initialFilter) {
    setLastInitial(initialFilter);
    setFilter(initialFilter);
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return practicals.filter((p) => {
      if (filter !== 'all' && p.subject !== filter) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.unit.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q)
      );
    });
  }, [practicals, filter, query]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex justify-start bg-slate-900/25"
      role="dialog"
      aria-modal="true"
      aria-label="Class 12 Practicals Catalog"
    >
      <div className="flex h-full w-full max-w-md flex-col border-r border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Class 12 Practicals</h2>
            <p className="text-xs text-slate-500 tabular-nums">
              {completedIds.length} / {practicals.length} recorded
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close practicals catalog"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3 border-b border-slate-200 px-5 py-3.5">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search practicals or units..."
              aria-label="Search practicals"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1" role="tablist" aria-label="Filter by subject">
            {(['all', 'chemistry', 'physics'] as const).map((tab) => {
              const active = filter === tab;
              const chemCount = practicals.filter((p) => p.subject === 'chemistry').length;
              const phyCount = practicals.filter((p) => p.subject === 'physics').length;
              const label =
                tab === 'all'
                  ? `All (${practicals.length})`
                  : tab === 'chemistry'
                    ? `Chemistry (${chemCount})`
                    : `Physics (${phyCount})`;
              return (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(tab)}
                  className={`flex-1 whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                    active ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="lab-scroll flex-1 overflow-y-auto px-3 py-2">
          {filtered.length === 0 ? (
            <p className="px-3 py-8 text-center text-sm text-slate-500">No practicals match your search.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {filtered.map((p) => {
                const isActive = p.id === activeId;
                const isDone = completedIds.includes(p.id);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      onSelect(p);
                      onClose();
                    }}
                    className={`flex w-full items-start justify-between gap-3 rounded-lg px-3 py-3 text-left transition-colors ${
                      isActive ? 'bg-blue-50/90 text-slate-900' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <span className="font-mono font-medium tabular-nums text-slate-600">{p.code}</span>
                        <span aria-hidden="true">·</span>
                        <span className="capitalize">{p.subject}</span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{p.unit}</span>
                      </div>
                      <p className={`mt-1 text-sm font-medium ${isActive ? 'text-blue-800' : 'text-slate-900'}`}>
                        {p.title}
                      </p>
                    </div>
                    {isDone && (
                      <span className="mt-1 shrink-0 text-emerald-700" aria-label="Recorded">
                        <Check className="h-4 w-4" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <button
        type="button"
        aria-label="Close overlay backdrop"
        onClick={onClose}
        className="flex-1 cursor-default"
      />
    </div>
  );
}
