import { useEffect, useMemo, useRef, useState } from "react";
import { observer } from "mobx-react-lite";
import { useRootStore } from "@/store/RootStore";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ChevronDown, ChevronUp, Search, X } from "lucide-react";
import type { TextElementManager } from "../../elements/managers/TextElementManager";
import type { StickyElementManager } from "../../elements/managers/StickyElementManager";

interface FindOnBoardProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const FindOnBoard = observer(function FindOnBoard({
  open,
  onOpenChange,
}: FindOnBoardProps) {
  const { rootStore } = useRootStore();
  const [query, setQuery] = useState("");
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setTimeout(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      }, 10);
    }
  }, [open]);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return rootStore.elementManager.all.filter((el) => {
      let text = el.label || "";
      if (el.type === "text") {
        text = (el as TextElementManager).text || "";
      } else if (el.type === "sticky") {
        text = (el as StickyElementManager).text || "";
      }
      return text.toLowerCase().includes(q);
    });
  }, [query, rootStore.elementManager.all]);

  const jumpToIndex = (nextIdx: number) => {
    if (matches.length === 0) return;
    const wrapped = ((nextIdx % matches.length) + matches.length) % matches.length;
    setActiveIdx(wrapped);
    const target = matches[wrapped];
    const b = target.getBounds();
    rootStore.canvasManager.panningManager.panToSceneCenter(
      b.x + b.width / 2,
      b.y + b.height / 2,
    );
    rootStore.selectionManager.selectElements([target.id]);
  };

  if (!open) return null;

  return (
    <div className="flex items-center gap-1.5 rounded-xl border bg-background/95 text-foreground p-1.5 shadow-lg backdrop-blur-md">
      <Search className="h-3.5 w-3.5 text-muted-foreground ml-1.5 shrink-0" />
      <Input
        ref={inputRef}
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setActiveIdx(0);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            jumpToIndex(e.shiftKey ? activeIdx - 1 : activeIdx + 1);
          } else if (e.key === "Escape") {
            e.preventDefault();
            onOpenChange(false);
          }
        }}
        placeholder="Find text on board..."
        className="h-7 w-44 border-0 bg-transparent px-1 text-xs focus-visible:ring-0"
      />
      {query.trim() && (
        <span className="text-[11px] font-mono text-muted-foreground px-1">
          {matches.length > 0 ? `${(activeIdx % matches.length) + 1}/${matches.length}` : "0/0"}
        </span>
      )}
      <Button
        size="icon-sm"
        variant="ghost"
        disabled={matches.length === 0}
        title="Previous match (Shift+Enter)"
        onClick={() => jumpToIndex(activeIdx - 1)}
      >
        <ChevronUp className="h-3.5 w-3.5" />
      </Button>
      <Button
        size="icon-sm"
        variant="ghost"
        disabled={matches.length === 0}
        title="Next match (Enter)"
        onClick={() => jumpToIndex(activeIdx + 1)}
      >
        <ChevronDown className="h-3.5 w-3.5" />
      </Button>
      <Button
        size="icon-sm"
        variant="ghost"
        title="Close (Esc)"
        onClick={() => onOpenChange(false)}
      >
        <X className="h-3.5 w-3.5" />
      </Button>
    </div>
  );
});

export default FindOnBoard;
