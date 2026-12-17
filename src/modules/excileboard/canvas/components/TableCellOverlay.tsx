import { useEffect, useRef, useState } from "react";
import { observer } from "mobx-react-lite";
import { useRootStore } from "@/store/RootStore";
import type { TableElementManager } from "../../elements/managers/TableElementManager";

const TableCellOverlay = observer(function TableCellOverlay() {
  const { rootStore } = useRootStore();
  const { canvasManager, elementManager, historyManager } = rootStore;
  const active = canvasManager.editingTableCell;

  const raw = active ? elementManager.get(active.id) : undefined;
  const tableEl = raw?.type === "table" ? (raw as TableElementManager) : undefined;

  const [draft, setDraft] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  void canvasManager.zoomManager.zoomPercentage;
  void canvasManager.panningManager.scrollX;
  void canvasManager.panningManager.scrollY;

  useEffect(() => {
    if (!active) return;
    const el = elementManager.get(active.id);
    if (!el || el.type !== "table") return;
    const t = el as TableElementManager;
    setDraft(t.cells[active.row]?.[active.col] ?? "");
    const timer = setTimeout(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    }, 10);
    return () => clearTimeout(timer);
  }, [active, elementManager]);

  if (!active || !tableEl) return null;

  const cellW = tableEl.width / Math.max(1, tableEl.cols);
  const cellH = tableEl.height / Math.max(1, tableEl.rows);
  const rect = canvasManager.sceneBoundsToViewportRect({
    x: tableEl.x + active.col * cellW,
    y: tableEl.y + active.row * cellH,
    width: cellW,
    height: cellH,
  });

  const commit = (closeAfter = true) => {
    const current = tableEl.cells[active.row]?.[active.col] ?? "";
    if (draft !== current) {
      tableEl.setCell(active.row, active.col, draft);
      historyManager.snapshot();
    }
    if (closeAfter) {
      canvasManager.stopTableCellEdit();
    }
  };

  const moveNext = (reverse = false) => {
    commit(false);
    const total = tableEl.rows * tableEl.cols;
    const currentIdx = active.row * tableEl.cols + active.col;
    const nextIdx = (currentIdx + (reverse ? -1 : 1) + total) % total;
    const nextRow = Math.floor(nextIdx / tableEl.cols);
    const nextCol = nextIdx % tableEl.cols;
    canvasManager.startTableCellEdit(tableEl.id, nextRow, nextCol);
  };

  return (
    <div
      className="absolute z-30 pointer-events-auto"
      style={{
        left: rect.left,
        top: rect.top,
        width: Math.max(48, rect.width),
        height: Math.max(28, rect.height),
      }}
      onMouseDown={(e) => e.stopPropagation()}
    >
      <input
        ref={inputRef}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => commit(true)}
        onKeyDown={(e) => {
          if (e.key === "Tab") {
            e.preventDefault();
            moveNext(e.shiftKey);
          } else if (e.key === "Enter") {
            e.preventDefault();
            const nextRow = active.row + 1;
            if (nextRow < tableEl.rows) {
              commit(false);
              canvasManager.startTableCellEdit(tableEl.id, nextRow, active.col);
            } else {
              commit(true);
            }
          } else if (e.key === "Escape") {
            e.preventDefault();
            canvasManager.stopTableCellEdit();
          }
        }}
        className="w-full h-full px-2 bg-background text-foreground text-xs font-medium border-2 border-primary rounded-sm shadow-sm outline-none"
      />
    </div>
  );
});

export default TableCellOverlay;
