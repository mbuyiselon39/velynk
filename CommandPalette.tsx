import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search, CornerDownLeft, Lock, FileText, Sun, Moon, Home, Command, ArrowUp, ArrowDown,
} from 'lucide-react';

/* =====================================================================
   VELYNK · COMMAND PALETTE  (⌘K / Ctrl+K)
   ---------------------------------------------------------------------
   One keystroke to reach any surface of the app. This is the fastest
   path through the product: no hunting the rail, no nested menus.
   Full keyboard support: ↑ ↓ to move, ⏎ to run, Esc to dismiss.
   ===================================================================== */

export interface CommandItem {
  id: string;
  label: string;
  hint?: string;
  group: string;
  icon: any;
  locked?: boolean;
  keywords?: string;
  run: () => void;
}

interface Props {
  open: boolean;
  onClose: () => void;
  items: CommandItem[];
}

export default function CommandPalette({ open, onClose, items }: Props) {
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActive(0);
      // focus after paint so the panel is already on screen
      const id = window.setTimeout(() => inputRef.current?.focus(), 30);
      return () => window.clearTimeout(id);
    }
  }, [open]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((item) =>
      `${item.label} ${item.group} ${item.keywords || ''}`.toLowerCase().includes(q)
    );
  }, [items, query]);

  // reset highlight when the result set changes
  useEffect(() => { setActive(0); }, [query]);

  // keep the highlighted row in view
  useEffect(() => {
    const el = listRef.current?.querySelector<HTMLElement>(`[data-idx="${active}"]`);
    el?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActive((v) => (results.length ? (v + 1) % results.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActive((v) => (results.length ? (v - 1 + results.length) % results.length : 0));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const item = results[active];
        if (item) {
          onClose();
          item.run();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, results, active, onClose]);

  if (!open) return null;

  // group while preserving order
  const grouped: { group: string; rows: { item: CommandItem; idx: number }[] }[] = [];
  results.forEach((item, idx) => {
    const last = grouped[grouped.length - 1];
    if (last && last.group === item.group) last.rows.push({ item, idx });
    else grouped.push({ group: item.group, rows: [{ item, idx }] });
  });

  return (
    <div className="fixed inset-0 z-[200] flex items-start justify-center px-4 pt-[12vh]" role="dialog" aria-modal="true" aria-label="Command palette">
      <div className="absolute inset-0 bg-[#06080e]/70 backdrop-blur-md animate-fadeIn" onClick={onClose} />

      <div className="relative w-full max-w-xl rounded-2xl overflow-hidden animate-scaleIn
                      bg-[#0a0d16]/95 border border-white/12
                      shadow-[0_40px_100px_-30px_rgba(0,0,0,0.9),0_0_0_1px_rgba(63, 143, 232,0.10)]
                      backdrop-blur-2xl">
        {/* signal hairline */}
        <span className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-400/70 to-transparent" aria-hidden="true" />

        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-white/8">
          <Search className="w-4 h-4 text-cyan-300/80 flex-shrink-0" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to a surface, or type a command…"
            className="flex-1 bg-transparent text-[14px] text-white placeholder-white/30 outline-none"
            aria-label="Search commands"
          />
          <kbd className="hidden sm:inline-flex items-center gap-0.5 kicker text-[9px] text-white/35 border border-white/12 rounded px-1.5 py-0.5">ESC</kbd>
        </div>

        <div ref={listRef} className="max-h-[52vh] overflow-y-auto py-1.5">
          {results.length === 0 && (
            <div className="px-4 py-10 text-center">
              <p className="text-sm text-white/50">No matches for “{query}”</p>
              <p className="text-[11px] text-white/25 mt-1">Try “invoice”, “payroll” or “theme”.</p>
            </div>
          )}

          {grouped.map((g) => (
            <div key={g.group}>
              <p className="px-4 pt-3 pb-1.5 kicker text-[8.5px] text-white/25">{g.group}</p>
              {g.rows.map(({ item, idx }) => {
                const isActive = idx === active;
                return (
                  <button
                    key={item.id}
                    data-idx={idx}
                    onMouseEnter={() => setActive(idx)}
                    onClick={() => { onClose(); item.run(); }}
                    className={`w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors ${isActive ? 'bg-white/[0.07]' : ''}`}
                  >
                    <span className={`w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 border ${isActive ? 'border-cyan-300/35 bg-cyan-300/10 text-cyan-200' : 'border-white/10 bg-white/[0.03] text-white/45'}`}>
                      <item.icon className="w-3.5 h-3.5" />
                    </span>
                    <span className={`flex-1 text-[13px] truncate ${isActive ? 'text-white' : 'text-white/65'}`}>
                      {item.label}
                    </span>
                    {item.hint && (
                      <span className="text-[10px] text-white/25 truncate max-w-[38%] hidden sm:block">{item.hint}</span>
                    )}
                    {item.locked && <Lock className="w-3 h-3 text-amber-300/60 flex-shrink-0" />}
                    {isActive && <CornerDownLeft className="w-3.5 h-3.5 text-cyan-300/80 flex-shrink-0" />}
                  </button>
                );
              })}
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between px-4 py-2.5 border-t border-white/8 bg-white/[0.02]">
          <div className="flex items-center gap-3 kicker text-[8.5px] text-white/25">
            <span className="flex items-center gap-1"><ArrowUp className="w-2.5 h-2.5" /><ArrowDown className="w-2.5 h-2.5" /> navigate</span>
            <span className="flex items-center gap-1"><CornerDownLeft className="w-2.5 h-2.5" /> open</span>
          </div>
          <span className="kicker text-[8.5px] text-white/25 flex items-center gap-1">
            <Command className="w-2.5 h-2.5" />K
          </span>
        </div>
      </div>
    </div>
  );
}

/* Small helper so App can build items without importing icons everywhere. */
export const paletteIcons = { Home, FileText, Sun, Moon };
