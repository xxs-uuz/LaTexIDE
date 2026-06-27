import { Command, Search, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

export type CommandAction = {
  id: string;
  label: string;
  description?: string;
  keywords?: string[];
  onSelect: () => void;
};

export function CommandPalette({
  open,
  title,
  placeholder,
  actions,
  onClose,
}: {
  open: boolean;
  title?: string;
  placeholder?: string;
  actions: CommandAction[];
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (!open) {
      setQuery("");
    }
  }, [open]);

  const filteredActions = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) {
      return actions;
    }
    return actions.filter((action) => {
      const haystack = [action.label, action.description ?? "", ...(action.keywords ?? [])].join(" ").toLowerCase();
      return haystack.includes(normalized);
    });
  }, [actions, query]);

  if (!open) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center px-4 py-20 backdrop-blur-sm" style={{ background: "var(--wb-bg-overlay)" }}>
      <div className="wb-elevated w-full max-w-2xl overflow-hidden rounded-2xl border">
        <div className="flex items-center justify-between border-b px-4 py-3" style={{ borderColor: "var(--wb-border-strong)" }}>
          <div className="wb-text-strong inline-flex items-center gap-2 text-sm">
            <Command size={16} className="wb-accent" />
            <span>{title || "命令面板"}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="wb-button rounded-md p-1.5"
          >
            <X size={16} />
          </button>
        </div>
        <div className="border-b px-4 py-3" style={{ borderColor: "var(--wb-border-strong)" }}>
          <label className="wb-inline-card flex items-center gap-3 rounded-xl px-4 py-3">
            <Search size={16} className="wb-text-dim" />
            <input
              autoFocus
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={placeholder || "输入命令或搜索操作"}
              className="wb-input w-full border-0 bg-transparent text-sm"
            />
          </label>
        </div>
        <div className="max-h-[420px] overflow-auto p-3">
          {filteredActions.length ? (
            <div className="space-y-2">
              {filteredActions.map((action) => (
                <button
                  key={action.id}
                  type="button"
                  onClick={() => {
                    action.onSelect();
                    onClose();
                  }}
                  className="wb-inline-card w-full rounded-xl px-4 py-3 text-left transition hover:translate-y-[-1px]"
                >
                  <div className="wb-text-strong text-sm font-medium">{action.label}</div>
                  {action.description ? <div className="wb-text-muted mt-1 text-xs leading-6">{action.description}</div> : null}
                </button>
              ))}
            </div>
          ) : (
            <div className="wb-inline-card wb-text-muted rounded-xl border border-dashed px-4 py-6 text-sm">
              没有匹配的命令，可尝试搜索“新建”“导出”“保存”“数据”等关键词。
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
